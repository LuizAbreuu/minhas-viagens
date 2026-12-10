/**
 * Convite por link ou código (aba Sobre). Cada convite vale para uma pessoa
 * e expira em 14 dias; só o dono gera, vê e cancela. Quem recebe entra pela
 * RPC aceitar_convite, que aceita o código como foi digitado.
 */
import 'expo-sqlite/localStorage/install';

import { supabase } from '@/lib/supabase';
import type { Papel } from '@/lib/viagens';

export type Convite = {
  id: string;
  codigo: string;
  papel: Exclude<Papel, 'dono'>;
  expira_em: string;
};

/** Convites ainda não usados e dentro do prazo. */
export async function listarConvitesPendentes(viagemId: string): Promise<Convite[]> {
  const { data, error } = await supabase
    .from('convites')
    .select('id, codigo, papel, expira_em')
    .eq('viagem_id', viagemId)
    .is('usado_em', null)
    .gt('expira_em', new Date().toISOString())
    .order('criado_em', { ascending: false })
    .returns<Convite[]>();
  if (error) throw error;
  return data ?? [];
}

export async function criarConvite(viagemId: string, papel: Convite['papel'], meuId: string): Promise<Convite> {
  const { data, error } = await supabase
    .from('convites')
    .insert({ viagem_id: viagemId, papel, criado_por_id: meuId })
    .select('id, codigo, papel, expira_em')
    .single<Convite>();
  if (error) throw error;
  return data;
}

export async function cancelarConvite(id: string): Promise<void> {
  const { error } = await supabase.from('convites').delete().eq('id', id);
  if (error) throw error;
}

/** Entra na viagem do convite e devolve o id dela. */
export async function aceitarConvite(codigo: string): Promise<string> {
  const { data, error } = await supabase.rpc('aceitar_convite', { p_codigo: codigo });
  if (error) throw error;
  return data as string;
}

/** "K7QMA2XP8N" -> "K7QM-A2XP-8N" (códigos antigos ficam como estão). */
export function formatarCodigoConvite(codigo: string): string {
  return /^[2-9A-HJ-NP-Z]{10}$/.test(codigo)
    ? `${codigo.slice(0, 4)}-${codigo.slice(4, 8)}-${codigo.slice(8)}`
    : codigo;
}

/**
 * Link que abre o app direto no convite. Fixo no esquema do app (e não
 * Linking.createURL) porque a mensagem vai para outra pessoa: no Expo Go o
 * createURL daria um exp:// do computador de quem gerou. O link só abre o
 * app em development build ou na versão da loja; no Expo Go vale o código.
 */
export function linkDoConvite(codigo: string): string {
  return `minhasviagens://convite/${codigo}`;
}

export function mensagemDoConvite(c: Convite, nomeViagem: string): string {
  const codigo = formatarCodigoConvite(c.codigo);
  return [
    `Vem comigo para "${nomeViagem}" no Minhas Viagens!`,
    '',
    `Abra o link: ${linkDoConvite(c.codigo)}`,
    '',
    `Ou, no app, toque em "Entrar com código" na aba Viagens e digite: ${codigo}`,
    '',
    'Se ainda não tem conta, crie uma antes. O convite vale por 14 dias e para uma pessoa.',
  ].join('\n');
}

// Convite aberto por link antes do login: guardado até a pessoa entrar
// (e completar o perfil), para então seguir para a viagem.
const CHAVE_PENDENTE = 'convitePendente';

export function guardarConvitePendente(codigo: string): void {
  localStorage.setItem(CHAVE_PENDENTE, codigo);
}

export function pegarConvitePendente(): string | null {
  const codigo = localStorage.getItem(CHAVE_PENDENTE);
  if (codigo) localStorage.removeItem(CHAVE_PENDENTE);
  return codigo;
}
