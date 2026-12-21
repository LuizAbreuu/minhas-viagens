/**
 * Notificações push (PRD 3.7). O banco agenda e envia os lembretes; aqui o app
 * pede a permissão, registra o aparelho e abre a viagem quando tocam no aviso.
 *
 * O Expo Go do Android não tem push remoto e lança erro ao registrar. Por isso
 * o módulo só é carregado no development build ou na versão da loja; no Expo Go
 * o resto do app continua funcionando.
 */
import 'expo-sqlite/localStorage/install';

import { isRunningInExpoGo } from 'expo';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { supabase } from '@/lib/supabase';

type Modulo = typeof import('expo-notifications');

const Notificacoes: Modulo | null =
  Platform.OS === 'web' || isRunningInExpoGo()
    ? null
    : // eslint-disable-next-line @typescript-eslint/no-require-imports
      (require('expo-notifications') as Modulo);

export const pushDisponivel = !!Notificacoes;

// Com o app aberto, mostra o aviso normalmente (no Android, sem som o aviso
// não desce na tela)
Notificacoes?.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

const CANAL = 'lembretes'; // o mesmo da Edge Function enviar-push
const CHAVE_TOKEN = 'pushToken';
const CHAVE_PERGUNTOU = 'pushPerguntou';

export type Permissao = 'permitida' | 'perguntar' | 'bloqueada' | 'indisponivel';

export async function lerPermissao(): Promise<Permissao> {
  if (!Notificacoes) return 'indisponivel';
  const p = await Notificacoes.getPermissionsAsync();
  if (p.granted) return 'permitida';
  return p.canAskAgain ? 'perguntar' : 'bloqueada';
}

/** Depois de criar uma viagem: mostra a tela de explicação uma vez por aparelho. */
export async function deveExplicarLembretes(): Promise<boolean> {
  if (localStorage.getItem(CHAVE_PERGUNTOU)) return false;
  return (await lerPermissao()) === 'perguntar';
}

export function marcarExplicacaoVista(): void {
  localStorage.setItem(CHAVE_PERGUNTOU, '1');
}

/** Pede a permissão do celular e, se a pessoa aceitar, registra o aparelho. */
export async function ativarNotificacoes(): Promise<Permissao> {
  if (!Notificacoes) return 'indisponivel';
  await criarCanal(); // no Android 13+, o pedido só aparece se já houver canal
  await Notificacoes.requestPermissionsAsync();
  const permissao = await lerPermissao();
  if (permissao === 'permitida') await registrarAparelho();
  return permissao;
}

async function criarCanal(): Promise<void> {
  if (!Notificacoes || Platform.OS !== 'android') return;
  await Notificacoes.setNotificationChannelAsync(CANAL, {
    name: 'Lembretes de viagem',
    importance: Notificacoes.AndroidImportance.HIGH,
  });
}

/** Com a permissão já dada, liga o token deste aparelho à conta atual. */
export async function registrarAparelho(): Promise<void> {
  if (!Notificacoes || (Platform.OS !== 'android' && Platform.OS !== 'ios')) return;
  if ((await lerPermissao()) !== 'permitida') return;

  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) throw new Error('Falta o projeto do Expo (extra.eas.projectId no app.json).');

  await criarCanal();
  const { data: token } = await Notificacoes.getExpoPushTokenAsync({ projectId });
  const { error } = await supabase.rpc('registrar_dispositivo', { p_token: token, p_plataforma: Platform.OS });
  if (error) throw error;
  localStorage.setItem(CHAVE_TOKEN, token);
}

/** Ao sair da conta: este aparelho deixa de receber os avisos dela. */
export async function esquecerAparelho(): Promise<void> {
  const token = localStorage.getItem(CHAVE_TOKEN);
  if (!token) return;
  const { error } = await supabase.from('dispositivos').delete().eq('expo_push_token', token);
  if (error) throw error;
  localStorage.removeItem(CHAVE_TOKEN);
}

/**
 * Chama `abrir` com a viagem do aviso tocado, inclusive quando o toque abriu o
 * app, e registra de novo se o token mudar. Devolve a função que desliga.
 */
export function ouvirNotificacoes(abrir: (viagemId: string) => void): () => void {
  const modulo = Notificacoes;
  if (!modulo) return () => {};

  type Resposta = ReturnType<Modulo['getLastNotificationResponse']>;
  const tratar = (r: Resposta) => {
    const viagem = r?.notification.request.content.data?.viagem;
    if (typeof viagem !== 'string') return;
    modulo.clearLastNotificationResponse();
    abrir(viagem);
  };

  tratar(modulo.getLastNotificationResponse());
  const toque = modulo.addNotificationResponseReceivedListener(tratar);
  const token = modulo.addPushTokenListener(() => {
    registrarAparelho().catch((e) => console.warn('Push: falha ao atualizar o token', e));
  });
  return () => {
    toque.remove();
    token.remove();
  };
}

// ---------------------------------------------------------------------------
// Preferências: uma chave por tipo. Sem linha no banco = ligado.
// ---------------------------------------------------------------------------

export type TipoAviso = 'lembrete_30d' | 'lembrete_7d' | 'lembrete_1d' | 'checkin_voo';

export const TIPOS_AVISO: { valor: TipoAviso; rotulo: string; detalhe: string }[] = [
  { valor: 'lembrete_30d', rotulo: '30 dias antes', detalhe: 'Para começar a organizar a viagem.' },
  { valor: 'lembrete_7d', rotulo: '7 dias antes', detalhe: 'Para conferir passagens e documentos.' },
  { valor: 'lembrete_1d', rotulo: '1 dia antes', detalhe: 'Com o horário da primeira partida.' },
  { valor: 'checkin_voo', rotulo: 'Check-in do voo', detalhe: '24 horas antes de cada voo do roteiro.' },
];

export async function listarAvisosDesligados(): Promise<Set<TipoAviso>> {
  const { data, error } = await supabase
    .from('preferencias_notificacao')
    .select('tipo')
    .eq('ativo', false)
    .returns<{ tipo: TipoAviso }[]>();
  if (error) throw error;
  return new Set((data ?? []).map((p) => p.tipo));
}

export async function salvarAviso(usuarioId: string, tipo: TipoAviso, ativo: boolean): Promise<void> {
  const { error } = await supabase
    .from('preferencias_notificacao')
    .upsert({ usuario_id: usuarioId, tipo, ativo });
  if (error) throw error;
}
