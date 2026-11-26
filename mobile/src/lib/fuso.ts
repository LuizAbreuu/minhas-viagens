/**
 * Horários dos trechos (PRD 3.3): o usuário digita a hora LOCAL de cada ponta
 * ("sai 22:10 de São Paulo, chega 01:05 em Buenos Aires") e o banco guarda o
 * instante em UTC (timestamptz). A conversão usa o fuso IANA da cidade.
 */
import type { DataISO } from '@/lib/datas';

export type HoraHHMM = string; // 'HH:MM'

const formatadores = new Map<string, Intl.DateTimeFormat>();

function formatador(fuso: string): Intl.DateTimeFormat {
  let f = formatadores.get(fuso);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: fuso,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    formatadores.set(fuso, f);
  }
  return f;
}

function partes(ms: number, fuso: string) {
  const p: Record<string, number> = {};
  for (const { type, value } of formatador(fuso).formatToParts(new Date(ms))) {
    if (type !== 'literal') p[type] = Number(value);
  }
  return { ano: p.year, mes: p.month, dia: p.day, hora: p.hour % 24, minuto: p.minute, segundo: p.second };
}

/** Diferença (ms) entre a hora local no fuso e o UTC, naquele instante. */
function deslocamento(ms: number, fuso: string): number {
  const p = partes(ms, fuso);
  return Date.UTC(p.ano, p.mes - 1, p.dia, p.hora, p.minuto, p.segundo) - Math.floor(ms / 1000) * 1000;
}

/** Data + hora locais num fuso → instante ISO (UTC) para gravar no banco. */
export function paraInstante(data: DataISO, hora: HoraHHMM, fuso: string): string {
  const [a, m, d] = data.split('-').map(Number);
  const [h, min] = hora.split(':').map(Number);
  const comoUTC = Date.UTC(a, m - 1, d, h, min);
  // Duas passadas resolvem a virada do horário de verão
  let ms = comoUTC - deslocamento(comoUTC, fuso);
  ms = comoUTC - deslocamento(ms, fuso);
  return new Date(ms).toISOString();
}

/** Instante do banco → data e hora locais no fuso da cidade. */
export function local(instante: string, fuso: string): { data: DataISO; hora: HoraHHMM } {
  const p = partes(new Date(instante).getTime(), fuso);
  const dd = (n: number) => String(n).padStart(2, '0');
  return { data: `${p.ano}-${dd(p.mes)}-${dd(p.dia)}`, hora: `${dd(p.hora)}:${dd(p.minuto)}` };
}

/** Aceita "2210", "22:10", "9:05" → "22:10" / "09:05". null se inválida. */
export function normalizarHora(texto: string): HoraHHMM | null {
  const dig = texto.replace(/\D/g, '');
  if (dig.length < 3 || dig.length > 4) return null;
  const h = Number(dig.slice(0, dig.length - 2));
  const m = Number(dig.slice(-2));
  if (h > 23 || m > 59) return null;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
