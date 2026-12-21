/**
 * Envia os lembretes vencidos pelo serviço de push do Expo e confere os
 * recibos dos envios anteriores. Chamada só pelo banco (disparar_push, no
 * pg_cron), que se identifica com o segredo guardado no Vault.
 * A fila, os textos e as preferências ficam no banco:
 * migrations/20261215120000_notificacoes_push.sql
 */
import { createClient } from 'npm:@supabase/supabase-js@2';

type Mensagem = { id: string; token: string; viagem_id: string; titulo: string; corpo: string };
type Envio = { ticket: string; token: string };
type Resultado = { status: 'ok' | 'error'; id?: string; message?: string; details?: { error?: string } };

const EXPO = Deno.env.get('EXPO_PUSH_URL') ?? 'https://exp.host/--/api/v2/push'; // trocada nos testes locais
const LOTE = 100; // máximo do Expo por chamada

const chaves = Deno.env.get('SUPABASE_SECRET_KEYS');
const banco = createClient(
  Deno.env.get('SUPABASE_URL')!,
  (chaves && JSON.parse(chaves).default) || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  { auth: { persistSession: false, autoRefreshToken: false } }
);

async function rpc<T>(nome: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await banco.rpc(nome, args);
  if (error) throw new Error(`${nome}: ${error.message}`);
  return data as T;
}

function chamarExpo(caminho: string, corpo: unknown): Promise<Response> {
  const acesso = Deno.env.get('EXPO_ACCESS_TOKEN'); // só se a segurança extra for ligada no Expo
  return fetch(`${EXPO}/${caminho}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(acesso ? { Authorization: `Bearer ${acesso}` } : {}),
    },
    body: JSON.stringify(corpo),
    signal: AbortSignal.timeout(15_000),
  });
}

async function enviar() {
  const mensagens = await rpc<Mensagem[]>('reservar_notificacoes');
  const enviadas = new Set<string>();
  const repetir = new Set<string>();
  const invalidos: string[] = [];

  for (let i = 0; i < mensagens.length; i += LOTE) {
    const lote = mensagens.slice(i, i + LOTE);
    let resultados: Resultado[];
    try {
      const r = await chamarExpo(
        'send',
        lote.map((m) => ({
          to: m.token,
          title: m.titulo,
          body: m.corpo,
          data: { viagem: m.viagem_id },
          channelId: 'lembretes',
          priority: 'high',
          sound: 'default',
        }))
      );
      if (!r.ok) {
        console.error(`Expo respondeu ${r.status}: ${await r.text()}`);
        // 400 é pedido malformado: repetir daria no mesmo
        if (r.status !== 400) lote.forEach((m) => repetir.add(m.id));
        continue;
      }
      resultados = (await r.json()).data;
    } catch (e) {
      console.error('Falha ao chamar o Expo:', e);
      lote.forEach((m) => repetir.add(m.id));
      continue;
    }

    const envios: Envio[] = [];
    resultados.forEach((res, j) => {
      const m = lote[j];
      if (res.status === 'ok' && res.id) {
        enviadas.add(m.id);
        envios.push({ ticket: res.id, token: m.token });
      } else {
        console.error('Envio recusado:', res.details?.error, res.message);
        if (res.details?.error === 'DeviceNotRegistered') invalidos.push(m.token);
        if (res.details?.error === 'MessageRateExceeded') repetir.add(m.id);
      }
    });
    if (envios.length) await rpc('registrar_envios_push', { p_envios: envios });
  }

  // Quem já recebeu em algum aparelho não recebe de novo
  const devolver = [...repetir].filter((id) => !enviadas.has(id));
  if (devolver.length) await rpc('devolver_notificacoes', { p_ids: devolver });
  if (invalidos.length) await rpc('concluir_envios_push', { p_tickets: [], p_tokens_invalidos: invalidos });
  return { enviadas: enviadas.size, devolvidas: devolver.length };
}

async function conferirRecibos() {
  const envios = await rpc<Envio[]>('envios_push_a_conferir');
  if (!envios.length) return { recibos: 0 };

  const r = await chamarExpo('getReceipts', { ids: envios.map((e) => e.ticket) });
  if (!r.ok) throw new Error(`Recibos: Expo respondeu ${r.status}`);
  const recibos = (await r.json()).data as Record<string, Resultado>;

  // Sem recibo ainda: fica para a próxima rodada (o banco descarta após 24 h)
  const prontos = envios.filter((e) => recibos[e.ticket]);
  const invalidos: string[] = [];
  for (const e of prontos) {
    const recibo = recibos[e.ticket];
    if (recibo.status !== 'error') continue;
    console.error('Entrega falhou:', recibo.details?.error, recibo.message);
    if (recibo.details?.error === 'DeviceNotRegistered') invalidos.push(e.token);
  }
  if (prontos.length) {
    await rpc('concluir_envios_push', {
      p_tickets: prontos.map((e) => e.ticket),
      p_tokens_invalidos: invalidos,
    });
  }
  return { recibos: prontos.length };
}

Deno.serve(async (req) => {
  const segredo = req.headers.get('x-push-segredo');
  try {
    if (!segredo || !(await rpc<boolean>('conferir_segredo_push', { p_segredo: segredo }))) {
      return Response.json({ erro: 'Não autorizado' }, { status: 401 });
    }
    const envio = await enviar();
    return Response.json({ ...envio, ...(await conferirRecibos()) });
  } catch (e) {
    console.error(e);
    return Response.json({ erro: 'Falha ao enviar' }, { status: 500 });
  }
});
