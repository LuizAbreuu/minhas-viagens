/**
 * Gastos da viagem (PRD 3.5). Todos os participantes veem todos os gastos.
 * Gastos com trecho_id/hospedagem_id vêm do roteiro e só são editados lá.
 */
import { diasEntre, type DataISO } from '@/lib/datas';
import { supabase } from '@/lib/supabase';

export type Categoria =
  | 'passagem'
  | 'hospedagem'
  | 'alimentacao'
  | 'transporte_local'
  | 'passeios'
  | 'compras'
  | 'outros';

export const CATEGORIAS: { valor: Categoria; rotulo: string }[] = [
  { valor: 'alimentacao', rotulo: 'Alimentação' },
  { valor: 'transporte_local', rotulo: 'Transporte local' },
  { valor: 'passeios', rotulo: 'Passeios' },
  { valor: 'compras', rotulo: 'Compras' },
  { valor: 'passagem', rotulo: 'Passagem' },
  { valor: 'hospedagem', rotulo: 'Hospedagem' },
  { valor: 'outros', rotulo: 'Outros' },
];

export function rotuloCategoria(c: Categoria): string {
  return CATEGORIAS.find((x) => x.valor === c)?.rotulo ?? c;
}

export type Gasto = {
  id: string;
  viagem_id: string;
  categoria: Categoria;
  descricao: string | null;
  valor: number;
  moeda: string;
  cotacao: number | null;
  cotacao_data: DataISO | null;
  valor_brl: number;
  milhas: number | null;
  data_compra: DataISO;
  pago_por_id: string | null;
  qtd_pessoas: number;
  trecho_id: string | null;
  hospedagem_id: string | null;
  criado_em: string;
};

const CAMPOS = `
  id, viagem_id, categoria, descricao, valor, moeda, cotacao, cotacao_data, valor_brl, milhas,
  data_compra, pago_por_id, qtd_pessoas, trecho_id, hospedagem_id, criado_em
`;

/** Mais recentes primeiro. */
export async function listarGastos(viagemId: string): Promise<Gasto[]> {
  const { data, error } = await supabase
    .from('gastos')
    .select(CAMPOS)
    .eq('viagem_id', viagemId)
    .order('data_compra', { ascending: false })
    .order('criado_em', { ascending: false })
    .returns<Gasto[]>();
  if (error) throw error;
  return data ?? [];
}

export async function buscarGasto(id: string): Promise<Gasto | null> {
  const { data, error } = await supabase.from('gastos').select(CAMPOS).eq('id', id).returns<Gasto[]>().maybeSingle();
  if (error) throw error;
  return data;
}

export type DadosGasto = {
  viagem_id: string;
  categoria: Categoria;
  descricao: string | null;
  valor: number;
  moeda: string;
  cotacao: number | null;
  cotacao_data: DataISO | null;
  valor_brl: number;
  data_compra: DataISO;
  pago_por_id: string | null;
  qtd_pessoas: number;
};

export async function salvarGasto(d: DadosGasto, id?: string): Promise<string> {
  const real = d.moeda === 'BRL';
  const linha = {
    ...d,
    cotacao: real ? null : d.cotacao,
    cotacao_data: real ? null : d.cotacao_data,
    valor_brl: real ? d.valor : d.valor_brl,
  };
  const q = id ? supabase.from('gastos').update(linha).eq('id', id) : supabase.from('gastos').insert(linha);
  const { data, error } = await q.select('id').single();
  if (error) throw error;
  return data.id;
}

export async function excluirGasto(id: string): Promise<void> {
  const { error } = await supabase.from('gastos').delete().eq('id', id);
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// Resumo
// ---------------------------------------------------------------------------

export type Resumo = {
  total: number;
  /** cada gasto dividido pelas pessoas que ele cobre */
  porPessoa: number;
  porPessoaDia: number;
  dias: number;
  porCategoria: { categoria: Categoria; total: number }[];
  /** milhas usadas em passagens/hospedagens (o total conta só as taxas) */
  milhas: number;
};

export function resumir(gastos: Gasto[], dataIda: DataISO, dataVolta: DataISO): Resumo {
  const dias = diasEntre(dataIda, dataVolta) + 1;
  const mapa = new Map<Categoria, number>();
  let total = 0;
  let porPessoa = 0;
  let milhas = 0;
  for (const g of gastos) {
    total += g.valor_brl;
    porPessoa += g.valor_brl / Math.max(1, g.qtd_pessoas);
    milhas += g.milhas ?? 0;
    mapa.set(g.categoria, (mapa.get(g.categoria) ?? 0) + g.valor_brl);
  }
  return {
    total,
    porPessoa,
    porPessoaDia: porPessoa / dias,
    dias,
    porCategoria: [...mapa.entries()]
      .map(([categoria, t]) => ({ categoria, total: t }))
      .sort((a, b) => b.total - a.total),
    milhas,
  };
}
