/** Valores em real. Outras moedas (PTAX) chegam com a tela de gastos. */

const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const INTEIRO = new Intl.NumberFormat('pt-BR');

/** "R$ 1.234,56" */
export function formatarBRL(v: number): string {
  return BRL.format(v);
}

/** "12.000" */
export function formatarInteiro(n: number): string {
  return INTEIRO.format(n);
}

/**
 * Lê o que o usuário digitou: "1.234,56", "1234,5", "1234.56", "R$ 90".
 * null se vazio ou inválido.
 */
export function lerValor(texto: string): number | null {
  let s = texto.replace(/R\$|\s/g, '');
  if (!s) return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ''); // "1.234" = mil e pouco
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  return Number(s);
}

/** Número → texto para o campo de edição ("1234,50"). */
export function valorParaCampo(v: number | null): string {
  return v == null ? '' : v.toFixed(2).replace('.', ',');
}

export function lerInteiro(texto: string): number | null {
  const dig = texto.replace(/\D/g, '');
  return dig ? Number(dig) : null;
}
