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
