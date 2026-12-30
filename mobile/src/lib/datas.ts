/**
 * Datas "de calendário" (data_ida, data_volta) chegam do banco como 'AAAA-MM-DD'
 * e são tratadas sem fuso, para não virar o dia anterior por causa do UTC.
 */

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export const MESES_LONGOS = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];
/** Semana começando na segunda, como no calendário do app. */
export const DIAS_SEMANA_CURTOS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];

export type DataISO = string; // 'AAAA-MM-DD'

export function paraISO(d: Date): DataISO {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dia = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${dia}`;
}

export function deISO(s: DataISO): Date {
  const [a, m, d] = s.split('-').map(Number);
  return new Date(a, m - 1, d);
}

export function hojeISO(): DataISO {
  return paraISO(new Date());
}

/** Diferença em dias de calendário (b - a). */
export function diasEntre(a: DataISO, b: DataISO): number {
  const ms = Date.UTC(...partes(b)) - Date.UTC(...partes(a));
  return Math.round(ms / 86_400_000);
}

function partes(s: DataISO): [number, number, number] {
  const [a, m, d] = s.split('-').map(Number);
  return [a, m - 1, d];
}

/** "1–7 dez" · "28 nov – 3 dez" · "28 dez 2026 – 3 jan 2027" · "4 dez" (mesmo dia) */
export function intervalo(ida: DataISO, volta: DataISO): string {
  const [a1, m1, d1] = partes(ida);
  const [a2, m2, d2] = partes(volta);
  const anoAtual = new Date().getFullYear();
  const mostrarAno = a1 !== a2 || a1 !== anoAtual;
  const sufixo = (a: number) => (mostrarAno ? ` ${a}` : '');
  if (ida === volta) return `${d1} ${MESES[m1]}${sufixo(a1)}`;
  if (a1 === a2 && m1 === m2) return `${d1}–${d2} ${MESES[m1]}${sufixo(a1)}`;
  if (a1 === a2) return `${d1} ${MESES[m1]} – ${d2} ${MESES[m2]}${sufixo(a1)}`;
  return `${d1} ${MESES[m1]} ${a1} – ${d2} ${MESES[m2]} ${a2}`;
}

const DIAS_SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

/** "sex, 04 dez" (com o ano quando não for o atual) */
export function diaComSemana(s: DataISO): string {
  const [a, m, d] = partes(s);
  const semana = DIAS_SEMANA[new Date(a, m, d).getDay()];
  const ano = a !== new Date().getFullYear() ? ` ${a}` : '';
  return `${semana}, ${String(d).padStart(2, '0')} ${MESES[m]}${ano}`;
}

/** "04 dez" */
export function diaMes(s: DataISO): string {
  const [, m, d] = partes(s);
  return `${String(d).padStart(2, '0')} ${MESES[m]}`;
}

/** Soma dias a uma data de calendário. */
export function somarDias(s: DataISO, n: number): DataISO {
  const [a, m, d] = partes(s);
  return paraISO(new Date(a, m, d + n));
}

/** "04/12/2026" → '2026-12-04'. null se inválida. */
export function lerDataBR(texto: string): DataISO | null {
  const r = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(texto.trim());
  if (!r) return null;
  const [d, m, a] = [Number(r[1]), Number(r[2]), Number(r[3])];
  const data = new Date(a, m - 1, d);
  if (data.getFullYear() !== a || data.getMonth() !== m - 1 || data.getDate() !== d) return null;
  return paraISO(data);
}

/** '2026-12-04' → "04/12/2026" */
export function dataBR(s: DataISO): string {
  const [a, m, d] = s.split('-');
  return `${d}/${m}/${a}`;
}

/** "jan 2027" — usado no nome sugerido da viagem. */
export function mesAno(s: DataISO): string {
  const [a, m] = partes(s);
  return `${MESES[m]} ${a}`;
}

/** "7 noites" · "1 noite" · "bate e volta" */
export function rotuloNoites(ida: DataISO, volta: DataISO): string {
  const n = noites(ida, volta);
  if (n === 0) return 'bate e volta';
  return `${n} ${n === 1 ? 'noite' : 'noites'}`;
}

/** Primeira letra maiúscula: "faltam 12 dias" → "Faltam 12 dias" */
export function capitalizar(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function noites(ida: DataISO, volta: DataISO): number {
  return diasEntre(ida, volta);
}

export type SituacaoViagem = 'proxima' | 'em_andamento' | 'passada';

export function situacao(ida: DataISO, volta: DataISO, hoje: DataISO = hojeISO()): SituacaoViagem {
  if (hoje < ida) return 'proxima';
  if (hoje > volta) return 'passada';
  return 'em_andamento';
}

/** "faltam 12 dias" · "é amanhã" · "é hoje" · "dia 3 de 7" · "terminou" */
export function contagem(ida: DataISO, volta: DataISO, hoje: DataISO = hojeISO()): string {
  const s = situacao(ida, volta, hoje);
  if (s === 'proxima') {
    const n = diasEntre(hoje, ida);
    if (n === 1) return 'é amanhã';
    return `faltam ${n} dias`;
  }
  if (s === 'em_andamento') {
    if (hoje === ida) return 'é hoje';
    return `dia ${diasEntre(ida, hoje) + 1} de ${diasEntre(ida, volta) + 1}`;
  }
  return 'terminou';
}
