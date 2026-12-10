import type { Cidade } from '@/lib/cidades';
import type { DataISO } from '@/lib/datas';
import { supabase } from '@/lib/supabase';

export type Papel = 'dono' | 'editor' | 'leitor';

export type Viagem = {
  id: string;
  nome: string;
  data_ida: DataISO;
  data_volta: DataISO;
  observacoes: string | null;
  arquivada: boolean;
  dono_id: string;
  cidade: Pick<Cidade, 'id' | 'nome' | 'estado' | 'pais' | 'pais_codigo' | 'fuso_horario'>;
  participantes: { usuario_id: string; papel: Papel; usuario: { nome: string } | null }[];
};

const CAMPOS = `
  id, nome, data_ida, data_volta, observacoes, arquivada, dono_id,
  cidade:cidades!cidade_destino_id (id, nome, estado, pais, pais_codigo, fuso_horario),
  participantes:viagem_participantes (usuario_id, papel, usuario:usuarios (nome))
`;

/** "Você" para o usuário atual; senão o primeiro nome. */
export function nomeParticipante(p: Viagem['participantes'][number], meuId: string | undefined): string {
  if (p.usuario_id === meuId) return 'Você';
  return p.usuario?.nome?.trim().split(/\s+/)[0] || 'Participante';
}

export async function listarViagens(): Promise<Viagem[]> {
  const { data, error } = await supabase
    .from('viagens')
    .select(CAMPOS)
    .order('data_ida', { ascending: true })
    .returns<Viagem[]>();
  if (error) throw error;
  return data ?? [];
}

export async function buscarViagem(id: string): Promise<Viagem | null> {
  const { data, error } = await supabase
    .from('viagens')
    .select(CAMPOS)
    .eq('id', id)
    .returns<Viagem[]>()
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function criarViagem(v: {
  donoId: string;
  nome: string;
  cidadeId: string;
  dataIda: DataISO;
  dataVolta: DataISO;
}): Promise<string> {
  const { data, error } = await supabase
    .from('viagens')
    .insert({
      dono_id: v.donoId,
      nome: v.nome,
      cidade_destino_id: v.cidadeId,
      data_ida: v.dataIda,
      data_volta: v.dataVolta,
    })
    .select('id')
    .single();
  if (error) throw error;
  return data.id;
}

/** Dono e editor mudam nome, destino, datas e observações. */
export async function editarViagem(
  id: string,
  v: { nome: string; cidadeId: string; dataIda: DataISO; dataVolta: DataISO; observacoes: string | null }
): Promise<void> {
  const { error } = await supabase
    .from('viagens')
    .update({
      nome: v.nome,
      cidade_destino_id: v.cidadeId,
      data_ida: v.dataIda,
      data_volta: v.dataVolta,
      observacoes: v.observacoes,
    })
    .eq('id', id);
  if (error) throw error;
}

/** Só o dono (o banco recusa os demais). Arquivar só esconde da lista. */
export async function arquivarViagem(id: string, arquivada: boolean): Promise<void> {
  const { error } = await supabase.from('viagens').update({ arquivada }).eq('id', id);
  if (error) throw error;
}

/** Só o dono. Leva junto roteiro, gastos, participantes e convites. */
export async function excluirViagem(id: string): Promise<void> {
  const { data, error } = await supabase.from('viagens').delete().eq('id', id).select('id');
  if (error) throw error;
  if (!data?.length) throw new Error('Só o dono pode excluir a viagem.');
}

/** Só o dono, e só amigos dele (a política do banco confere). */
export async function adicionarParticipante(viagemId: string, usuarioId: string, papel: Papel): Promise<void> {
  const { error } = await supabase
    .from('viagem_participantes')
    .insert({ viagem_id: viagemId, usuario_id: usuarioId, papel });
  if (error) throw error;
}

export async function mudarPapel(viagemId: string, usuarioId: string, papel: Papel): Promise<void> {
  const { data, error } = await supabase
    .from('viagem_participantes')
    .update({ papel })
    .eq('viagem_id', viagemId)
    .eq('usuario_id', usuarioId)
    .select('usuario_id');
  if (error) throw error;
  if (!data?.length) throw new Error('Não foi possível trocar o papel.');
}

/** O dono remove alguém; qualquer outro participante remove a si mesmo (sair). */
export async function removerParticipante(viagemId: string, usuarioId: string): Promise<void> {
  const { data, error } = await supabase
    .from('viagem_participantes')
    .delete()
    .eq('viagem_id', viagemId)
    .eq('usuario_id', usuarioId)
    .select('usuario_id');
  if (error) throw error;
  if (!data?.length) throw new Error('Não foi possível remover.');
}
