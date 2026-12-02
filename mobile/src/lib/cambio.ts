/**
 * Câmbio (PRD 3.5, decisão 10): PTAX de fechamento mais recente até a data do
 * gasto, da API do Banco Central. A PTAX só existe para 10 moedas; para as
 * outras (peso argentino, chileno…) o usuário informa a cotação que pagou.
 */
import type { DataISO } from '@/lib/datas';
import { somarDias } from '@/lib/datas';

export type Moeda = { codigo: string; nome: string; ptax: boolean; comum?: boolean };

export const MOEDAS: Moeda[] = [
  { codigo: 'BRL', nome: 'Real', ptax: false, comum: true },
  { codigo: 'USD', nome: 'Dólar americano', ptax: true, comum: true },
  { codigo: 'EUR', nome: 'Euro', ptax: true, comum: true },
  { codigo: 'ARS', nome: 'Peso argentino', ptax: false, comum: true },
  { codigo: 'GBP', nome: 'Libra esterlina', ptax: true, comum: true },
  { codigo: 'CLP', nome: 'Peso chileno', ptax: false, comum: true },
  { codigo: 'UYU', nome: 'Peso uruguaio', ptax: false },
  { codigo: 'PYG', nome: 'Guarani paraguaio', ptax: false },
  { codigo: 'PEN', nome: 'Sol peruano', ptax: false },
  { codigo: 'COP', nome: 'Peso colombiano', ptax: false },
  { codigo: 'MXN', nome: 'Peso mexicano', ptax: false },
  { codigo: 'CAD', nome: 'Dólar canadense', ptax: true },
  { codigo: 'AUD', nome: 'Dólar australiano', ptax: true },
  { codigo: 'CHF', nome: 'Franco suíço', ptax: true },
  { codigo: 'JPY', nome: 'Iene', ptax: true },
  { codigo: 'DKK', nome: 'Coroa dinamarquesa', ptax: true },
  { codigo: 'NOK', nome: 'Coroa norueguesa', ptax: true },
  { codigo: 'SEK', nome: 'Coroa sueca', ptax: true },
];

export function temPtax(codigo: string): boolean {
  return MOEDAS.some((m) => m.codigo === codigo && m.ptax);
}

export type Cotacao = { cotacao: number; data: DataISO };

const PTAX_URL = 'https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata';
const cache = new Map<string, Cotacao>();

/** 'AAAA-MM-DD' → "MM-DD-AAAA" (formato da API do BC) */
function dataBC(d: DataISO): string {
  const [a, m, dia] = d.split('-');
  return `${m}-${dia}-${a}`;
}

/**
 * PTAX de venda do último boletim de fechamento até a data (inclusive).
 * Fim de semana, feriado ou antes das 13h: vale o último dia útil.
 */
export async function buscarPtax(moeda: string, data: DataISO, sinal?: AbortSignal): Promise<Cotacao> {
  const chave = `${moeda}|${data}`;
  const salvo = cache.get(chave);
  if (salvo) return salvo;

  const params = [
    `@moeda='${moeda}'`,
    `@dataInicial='${dataBC(somarDias(data, -10))}'`,
    `@dataFinalCotacao='${dataBC(data)}'`,
    `$filter=${encodeURIComponent("tipoBoletim eq 'Fechamento'")}`,
    `$orderby=${encodeURIComponent('dataHoraCotacao desc')}`,
    '$top=1',
    '$format=json',
  ].join('&');
  const url = `${PTAX_URL}/CotacaoMoedaPeriodo(moeda=@moeda,dataInicial=@dataInicial,dataFinalCotacao=@dataFinalCotacao)?${params}`;

  const resp = await fetch(url, { signal: sinal });
  if (!resp.ok) throw new Error(`Cotação indisponível (${resp.status})`);
  const json = (await resp.json()) as { value: { cotacaoVenda: number; dataHoraCotacao: string }[] };
  const ultima = json.value[0];
  if (!ultima) throw new Error('Sem cotação PTAX para essa data.');

  const resultado = { cotacao: ultima.cotacaoVenda, data: ultima.dataHoraCotacao.slice(0, 10) };
  cache.set(chave, resultado);
  return resultado;
}

/** "5,543" ou "0,0055" → número (até 6 casas). null se inválido. */
export function lerCotacao(texto: string): number | null {
  let s = texto.trim();
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  if (!/^\d+(\.\d{1,6})?$/.test(s)) return null;
  const n = Number(s);
  return n > 0 ? n : null;
}

export function paraReais(valor: number, cotacao: number): number {
  return Math.round(valor * cotacao * 100) / 100;
}
