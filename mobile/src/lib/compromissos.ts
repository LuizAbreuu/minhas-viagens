/**
 * O que vem a seguir numa viagem (tela Início): próximos embarques, check-ins
 * e check-outs, e a hospedagem de hoje. Trecho usa o horário local da origem;
 * hospedagem só tem data.
 */
import { diaComSemana, diasEntre, hojeISO, type DataISO } from '@/lib/datas';
import { local } from '@/lib/fuso';
import type { Hospedagem, Trecho } from '@/lib/roteiro';

export type Compromisso =
  | { chave: string; dia: DataISO; hora: string; tipo: 'trecho'; trecho: Trecho }
  | { chave: string; dia: DataISO; hora: null; tipo: 'checkin' | 'checkout'; hospedagem: Hospedagem };

// Horários típicos, só para ordenar dentro do dia (como na linha do tempo)
const ORDEM = { checkin: '14:00', checkout: '11:00' } as const;
const horaParaOrdenar = (c: Compromisso) => (c.tipo === 'trecho' ? c.hora : ORDEM[c.tipo]);

/** Onde a pessoa dorme hoje. Na troca de hotel, vale o do check-in. */
export function hospedagemDeHoje(hospedagens: Hospedagem[], hoje: DataISO = hojeISO()): Hospedagem | null {
  const atuais = hospedagens.filter((h) => h.checkin <= hoje && hoje < h.checkout);
  return atuais.sort((a, b) => b.checkin.localeCompare(a.checkin))[0] ?? null;
}

/**
 * Os próximos compromissos, em ordem. O próximo trecho entra sempre, mesmo
 * que venha depois do limite. `atual` é a hospedagem já mostrada à parte: o
 * check-in dela não se repete aqui.
 */
export function proximosCompromissos(
  trechos: Trecho[],
  hospedagens: Hospedagem[],
  atual: Hospedagem | null = null,
  limite = 3,
  agora: Date = new Date(),
  hoje: DataISO = hojeISO()
): Compromisso[] {
  const lista: Compromisso[] = [];
  for (const t of trechos) {
    if (new Date(t.partida_em).getTime() <= agora.getTime()) continue;
    const p = local(t.partida_em, t.origem.fuso_horario);
    lista.push({ chave: `t${t.id}`, dia: p.data, hora: p.hora, tipo: 'trecho', trecho: t });
  }
  for (const h of hospedagens) {
    if (h.checkin >= hoje && h.id !== atual?.id) {
      lista.push({ chave: `i${h.id}`, dia: h.checkin, hora: null, tipo: 'checkin', hospedagem: h });
    }
    if (h.checkout >= hoje) {
      lista.push({ chave: `o${h.id}`, dia: h.checkout, hora: null, tipo: 'checkout', hospedagem: h });
    }
  }
  lista.sort((a, b) => a.dia.localeCompare(b.dia) || horaParaOrdenar(a).localeCompare(horaParaOrdenar(b)));

  const primeiros = lista.slice(0, limite);
  const trecho = lista.find((c) => c.tipo === 'trecho');
  if (trecho && !primeiros.includes(trecho)) primeiros.push(trecho);
  return primeiros;
}

/** "hoje" · "amanhã" · "sex, 04 dez" */
export function diaRelativo(dia: DataISO, hoje: DataISO = hojeISO()): string {
  const n = diasEntre(hoje, dia);
  if (n === 0) return 'hoje';
  if (n === 1) return 'amanhã';
  return diaComSemana(dia);
}
