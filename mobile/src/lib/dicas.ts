/**
 * Dicas de passeio (PRD 3.8). Toda dica é de uma cidade; na fase 2 só o
 * autor e os amigos dele veem (regra no banco).
 */
import type { Cidade } from '@/lib/cidades';
import { supabase } from '@/lib/supabase';

export type CategoriaDica = 'restaurante' | 'passeio' | 'praia' | 'vida_noturna' | 'compras' | 'evite';

export const CATEGORIAS_DICA: { valor: CategoriaDica; rotulo: string }[] = [
  { valor: 'restaurante', rotulo: 'Restaurante' },
  { valor: 'passeio', rotulo: 'Passeio' },
  { valor: 'praia', rotulo: 'Praia' },
  { valor: 'vida_noturna', rotulo: 'Vida noturna' },
  { valor: 'compras', rotulo: 'Compras' },
  { valor: 'evite', rotulo: 'Evite isso' },
];

export function rotuloCategoriaDica(c: CategoriaDica): string {
  return CATEGORIAS_DICA.find((x) => x.valor === c)?.rotulo ?? c;
}

/** 1..4 -> "$".."$$$$" */
export function rotuloPreco(faixa: number | null): string | null {
  return faixa ? '$'.repeat(faixa) : null;
}

export type Dica = {
  id: string;
  autor_id: string;
  titulo: string;
  descricao: string | null;
  categoria: CategoriaDica;
  faixa_preco: number | null;
  criado_em: string;
  cidade: Cidade;
  autor: { nome: string } | null;
};

const CAMPOS = `
  id, autor_id, titulo, descricao, categoria, faixa_preco, criado_em,
  cidade:cidades (id, nome, estado, pais, pais_codigo, fuso_horario),
  autor:usuarios!autor_id (nome)
`;

/** Dicas de um autor (as minhas ou as de um amigo), mais recentes primeiro. */
export async function listarDicasDoAutor(autorId: string): Promise<Dica[]> {
  const { data, error } = await supabase
    .from('dicas')
    .select(CAMPOS)
    .eq('autor_id', autorId)
    .order('criado_em', { ascending: false })
    .returns<Dica[]>();
  if (error) throw error;
  return data ?? [];
}

export async function buscarDica(id: string): Promise<Dica | null> {
  const { data, error } = await supabase
    .from('dicas')
    .select(CAMPOS)
    .eq('id', id)
    .returns<Dica[]>()
    .maybeSingle();
  if (error) throw error;
  return data;
}

export type DadosDica = {
  cidade_id: string;
  titulo: string;
  descricao: string | null;
  categoria: CategoriaDica;
  faixa_preco: number | null;
};

/** Cria (sem id) ou atualiza a dica. Devolve o id. */
export async function salvarDica(d: DadosDica, id?: string): Promise<string> {
  const q = id ? supabase.from('dicas').update(d).eq('id', id) : supabase.from('dicas').insert(d);
  const { data, error } = await q.select('id').single();
  if (error) throw error;
  return data.id;
}

export async function excluirDica(id: string): Promise<void> {
  const { error } = await supabase.from('dicas').delete().eq('id', id);
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// Dicas dos amigos dentro da viagem
// ---------------------------------------------------------------------------

export type StatusSalva = 'quero_ir' | 'fui';

/** Dica de amigo para o destino da viagem, com o que eu salvei e o selo. */
export type DicaDaViagem = {
  id: string;
  autor_id: string;
  autor_nome: string;
  titulo: string;
  descricao: string | null;
  categoria: CategoriaDica;
  faixa_preco: number | null;
  criado_em: string;
  salva: StatusSalva | null;
  recomendo: boolean | null;
  /** Eu ("Você") e amigos que foram e recomendam */
  recomendado_por: string[];
};

export async function listarDicasDaViagem(viagemId: string): Promise<DicaDaViagem[]> {
  const { data, error } = await supabase.rpc('dicas_da_viagem', { p_viagem: viagemId });
  if (error) throw error;
  return (data ?? []) as DicaDaViagem[];
}

/** Salva na viagem ("quero ir") ou atualiza o status. */
export async function marcarDica(
  dicaId: string,
  viagemId: string,
  usuarioId: string,
  status: StatusSalva,
  recomendo: boolean | null = null
): Promise<void> {
  const { error } = await supabase.from('dicas_salvas').upsert(
    { dica_id: dicaId, viagem_id: viagemId, usuario_id: usuarioId, status, recomendo: status === 'fui' ? recomendo : null },
    { onConflict: 'dica_id,viagem_id,usuario_id' }
  );
  if (error) throw error;
}

export async function removerDicaSalva(dicaId: string, viagemId: string, usuarioId: string): Promise<void> {
  const { error } = await supabase
    .from('dicas_salvas')
    .delete()
    .eq('dica_id', dicaId)
    .eq('viagem_id', viagemId)
    .eq('usuario_id', usuarioId);
  if (error) throw error;
}

/** Já deixei alguma dica nesta cidade? (para o convite do fim da viagem) */
export async function tenhoDicasNaCidade(usuarioId: string, cidadeId: string): Promise<boolean> {
  const { count, error } = await supabase
    .from('dicas')
    .select('id', { count: 'exact', head: true })
    .eq('autor_id', usuarioId)
    .eq('cidade_id', cidadeId);
  if (error) throw error;
  return (count ?? 0) > 0;
}

/** Agrupa por cidade, na ordem em que as cidades aparecem. */
export function agruparPorCidade(dicas: Dica[]): { cidade: Cidade; dicas: Dica[] }[] {
  const grupos = new Map<string, { cidade: Cidade; dicas: Dica[] }>();
  for (const d of dicas) {
    const g = grupos.get(d.cidade.id) ?? { cidade: d.cidade, dicas: [] };
    g.dicas.push(d);
    grupos.set(d.cidade.id, g);
  }
  return [...grupos.values()];
}
