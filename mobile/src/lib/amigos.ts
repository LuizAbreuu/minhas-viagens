/**
 * Amizades (PRD 3.8). Adicionar amigo pelo e-mail exato ou pelo código de
 * amigo; tudo passa por funções do banco (a tabela não é lida direto).
 */
import { supabase } from '@/lib/supabase';

export type SituacaoAmizade = 'amigo' | 'recebido' | 'enviado';

export type Amizade = {
  id: string;
  usuario_id: string;
  nome: string;
  foto_url: string | null;
  situacao: SituacaoAmizade;
  desde: string;
};

export type Pessoa = { id: string; nome: string; foto_url: string | null };

export async function listarAmizades(): Promise<Amizade[]> {
  const { data, error } = await supabase.rpc('minhas_amizades');
  if (error) throw error;
  return (data ?? []) as Amizade[];
}

/** Acha alguém pelo e-mail exato ou pelo código de amigo. null = ninguém. */
export async function encontrarPessoa(texto: string): Promise<Pessoa | null> {
  const t = texto.trim();
  const { data, error } = t.includes('@')
    ? await supabase.rpc('buscar_usuario_por_email', { p_email: t })
    : await supabase.rpc('buscar_usuario_por_codigo', { p_codigo: t });
  if (error) throw error;
  return ((data ?? []) as Pessoa[])[0] ?? null;
}

/** 'amigo' quando a outra pessoa já tinha pedido; 'enviado' nos demais casos. */
export async function pedirAmizade(usuarioId: string): Promise<'amigo' | 'enviado'> {
  const { data, error } = await supabase.rpc('pedir_amizade', { p_usuario: usuarioId });
  if (error) throw error;
  return data as 'amigo' | 'enviado';
}

export async function responderAmizade(id: string, aceitar: boolean): Promise<void> {
  const { error } = await supabase.rpc('responder_amizade', { p_id: id, p_aceitar: aceitar });
  if (error) throw error;
}

/** Desfaz a amizade ou cancela um pedido enviado. */
export async function desfazerAmizade(id: string): Promise<void> {
  const { error } = await supabase.rpc('desfazer_amizade', { p_id: id });
  if (error) throw error;
}

/** "K7QMA2XP" -> "K7QM-A2XP" */
export function formatarCodigo(codigo: string): string {
  return codigo.length === 8 ? `${codigo.slice(0, 4)}-${codigo.slice(4)}` : codigo;
}
