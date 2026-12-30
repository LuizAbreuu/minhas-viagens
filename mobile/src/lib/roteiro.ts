/**
 * Trechos e hospedagens (PRD 3.3 e 3.4). O valor fica no próprio item; um
 * gatilho no banco cria, atualiza ou apaga o gasto ligado.
 */
import type { Cidade } from '@/lib/cidades';
import type { DataISO } from '@/lib/datas';
import { supabase } from '@/lib/supabase';

export type TipoTrecho = 'aviao' | 'onibus' | 'carro' | 'trem' | 'outro';
export type TipoTerminal = 'aeroporto' | 'rodoviaria' | 'estacao';

export const TIPOS_TRECHO: { valor: TipoTrecho; rotulo: string }[] = [
  { valor: 'aviao', rotulo: 'Avião' },
  { valor: 'onibus', rotulo: 'Ônibus' },
  { valor: 'carro', rotulo: 'Carro' },
  { valor: 'trem', rotulo: 'Trem' },
  { valor: 'outro', rotulo: 'Outro' },
];

/** "Voo para Lisboa" · "Ônibus para Santos" */
export function tituloTrecho(t: Pick<Trecho, 'tipo' | 'destino'>): string {
  const nomes: Record<TipoTrecho, string> = { aviao: 'Voo', onibus: 'Ônibus', carro: 'Carro', trem: 'Trem', outro: 'Trajeto' };
  return `${nomes[t.tipo]} para ${t.destino.nome}`;
}

/** Que tipo de terminal faz sentido para cada transporte (carro/outro: nenhum). */
export const TERMINAL_DO_TIPO: Record<TipoTrecho, TipoTerminal | null> = {
  aviao: 'aeroporto',
  onibus: 'rodoviaria',
  trem: 'estacao',
  carro: null,
  outro: null,
};

export const ROTULO_TERMINAL: Record<TipoTerminal, string> = {
  aeroporto: 'Aeroporto',
  rodoviaria: 'Rodoviária',
  estacao: 'Estação',
};

/**
 * Terminal de transporte. Aeroporto da base (OurAirports) não pertence a uma
 * cidade do catálogo: tem município e país próprios (cidade_id nulo).
 */
export type Terminal = {
  id: string;
  tipo: TipoTerminal;
  codigo: string | null;
  nome: string;
  cidade_id: string | null;
  municipio: string | null;
  pais_codigo: string | null;
  /** só na busca de aeroportos: distância até a cidade escolhida */
  distancia_km?: number | null;
};

/**
 * Campos de valor, iguais em trecho e hospedagem. Em moeda estrangeira, a
 * cotação e a data dela ficam guardadas e o valor_brl não é recalculado.
 */
export type Valor = {
  valor: number | null;
  moeda: string;
  cotacao: number | null;
  cotacao_data: DataISO | null;
  valor_brl: number | null;
  milhas: number | null;
  data_compra: DataISO | null;
  qtd_pessoas: number;
  pago_por_id: string | null;
};

export type Trecho = Valor & {
  id: string;
  viagem_id: string;
  tipo: TipoTrecho;
  partida_em: string;
  chegada_em: string | null;
  companhia: string | null;
  numero: string | null;
  codigo_reserva: string | null;
  origem: Cidade;
  destino: Cidade;
  origem_terminal: Terminal | null;
  destino_terminal: Terminal | null;
};

export type Hospedagem = Valor & {
  id: string;
  viagem_id: string;
  nome: string;
  endereco: string | null;
  checkin: DataISO;
  checkout: DataISO;
  codigo_reserva: string | null;
  link: string | null;
};

const CIDADE = 'id, nome, estado, pais, pais_codigo, fuso_horario';
const TERMINAL = 'id, tipo, codigo, nome, cidade_id, municipio, pais_codigo';
const VALOR = 'valor, moeda, cotacao, cotacao_data, valor_brl, milhas, data_compra, qtd_pessoas, pago_por_id';

const CAMPOS_TRECHO = `
  id, viagem_id, tipo, partida_em, chegada_em, companhia, numero, codigo_reserva, ${VALOR},
  origem:cidades!origem_cidade_id (${CIDADE}),
  destino:cidades!destino_cidade_id (${CIDADE}),
  origem_terminal:terminais!origem_terminal_id (${TERMINAL}),
  destino_terminal:terminais!destino_terminal_id (${TERMINAL})
`;

const CAMPOS_HOSPEDAGEM = `id, viagem_id, nome, endereco, checkin, checkout, codigo_reserva, link, ${VALOR}`;

export async function listarRoteiro(viagemId: string): Promise<{ trechos: Trecho[]; hospedagens: Hospedagem[] }> {
  const [t, h] = await Promise.all([
    supabase.from('trechos').select(CAMPOS_TRECHO).eq('viagem_id', viagemId).order('partida_em').returns<Trecho[]>(),
    supabase
      .from('hospedagens')
      .select(CAMPOS_HOSPEDAGEM)
      .eq('viagem_id', viagemId)
      .order('checkin')
      .returns<Hospedagem[]>(),
  ]);
  if (t.error) throw t.error;
  if (h.error) throw h.error;
  return { trechos: t.data ?? [], hospedagens: h.data ?? [] };
}

export async function buscarTrecho(id: string): Promise<Trecho | null> {
  const { data, error } = await supabase
    .from('trechos')
    .select(CAMPOS_TRECHO)
    .eq('id', id)
    .returns<Trecho[]>()
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function buscarHospedagem(id: string): Promise<Hospedagem | null> {
  const { data, error } = await supabase
    .from('hospedagens')
    .select(CAMPOS_HOSPEDAGEM)
    .eq('id', id)
    .returns<Hospedagem[]>()
    .maybeSingle();
  if (error) throw error;
  return data;
}

/** Colunas de valor no formato do banco. Sem valor, zera o resto (e o gasto ligado some). */
function colunasValor(v: Valor) {
  const temValor = v.valor != null;
  const real = v.moeda === 'BRL';
  return {
    valor: v.valor,
    moeda: temValor ? v.moeda : 'BRL',
    cotacao: temValor && !real ? v.cotacao : null,
    cotacao_data: temValor && !real ? v.cotacao_data : null,
    valor_brl: temValor ? (real ? v.valor : v.valor_brl) : null,
    milhas: temValor ? v.milhas : null,
    data_compra: temValor ? v.data_compra : null,
    qtd_pessoas: v.qtd_pessoas,
    pago_por_id: v.pago_por_id,
  };
}

export type DadosTrecho = Valor & {
  viagem_id: string;
  tipo: TipoTrecho;
  origem_cidade_id: string;
  destino_cidade_id: string;
  origem_terminal_id: string | null;
  destino_terminal_id: string | null;
  partida_em: string;
  chegada_em: string | null;
  companhia: string | null;
  numero: string | null;
  codigo_reserva: string | null;
};

/** Cria (sem id) ou atualiza o trecho. Devolve o id. */
export async function salvarTrecho(d: DadosTrecho, id?: string): Promise<string> {
  const linha = {
    viagem_id: d.viagem_id,
    tipo: d.tipo,
    origem_cidade_id: d.origem_cidade_id,
    destino_cidade_id: d.destino_cidade_id,
    origem_terminal_id: d.origem_terminal_id,
    destino_terminal_id: d.destino_terminal_id,
    partida_em: d.partida_em,
    chegada_em: d.chegada_em,
    companhia: d.companhia,
    numero: d.numero,
    codigo_reserva: d.codigo_reserva,
    ...colunasValor(d),
  };
  const q = id
    ? supabase.from('trechos').update(linha).eq('id', id)
    : supabase.from('trechos').insert(linha);
  const { data, error } = await q.select('id').single();
  if (error) throw error;
  return data.id;
}

export async function excluirTrecho(id: string): Promise<void> {
  const { error } = await supabase.from('trechos').delete().eq('id', id);
  if (error) throw error;
}

export type DadosHospedagem = Valor & {
  viagem_id: string;
  nome: string;
  endereco: string | null;
  checkin: DataISO;
  checkout: DataISO;
  codigo_reserva: string | null;
  link: string | null;
};

export async function salvarHospedagem(d: DadosHospedagem, id?: string): Promise<string> {
  const linha = {
    viagem_id: d.viagem_id,
    nome: d.nome,
    endereco: d.endereco,
    checkin: d.checkin,
    checkout: d.checkout,
    codigo_reserva: d.codigo_reserva,
    link: d.link,
    ...colunasValor(d),
  };
  const q = id
    ? supabase.from('hospedagens').update(linha).eq('id', id)
    : supabase.from('hospedagens').insert(linha);
  const { data, error } = await q.select('id').single();
  if (error) throw error;
  return data.id;
}

export async function excluirHospedagem(id: string): Promise<void> {
  const { error } = await supabase.from('hospedagens').delete().eq('id', id);
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// Terminais
// ---------------------------------------------------------------------------

/**
 * Aeroportos da base + os digitados por usuários nessa cidade. Sem texto: os
 * mais próximos da cidade (até 200 km). Com texto: código, nome ou município,
 * em qualquer lugar do mundo, desempatando pela distância.
 */
export async function buscarAeroportos(cidadeId: string, texto: string): Promise<Terminal[]> {
  const { data, error } = await supabase.rpc('buscar_aeroportos', { p_texto: texto.trim(), p_cidade: cidadeId });
  if (error) throw error;
  return (data ?? []) as Terminal[];
}

/** Terminais de uma cidade, filtrados pelo texto (nome ou código). */
export async function buscarTerminais(cidadeId: string, tipo: TipoTerminal, texto: string): Promise<Terminal[]> {
  if (tipo === 'aeroporto') return buscarAeroportos(cidadeId, texto);
  // Tira os caracteres que têm significado no filtro do PostgREST
  const q = texto.replace(/[,()%*\\]/g, ' ').trim();
  let consulta = supabase
    .from('terminais')
    .select(TERMINAL)
    .eq('cidade_id', cidadeId)
    .eq('tipo', tipo)
    .order('codigo', { nullsFirst: false })
    .order('nome')
    .limit(8);
  if (q) consulta = consulta.or(`nome.ilike.%${q}%,codigo.ilike.${q}%`);
  const { data, error } = await consulta.returns<Terminal[]>();
  if (error) throw error;
  return data ?? [];
}

/**
 * Terminal digitado pelo usuário (decisão 9: lista inicial + texto livre).
 * Se já existir um com o mesmo nome na cidade, reaproveita.
 */
export async function criarTerminal(cidadeId: string, tipo: TipoTerminal, nome: string, usuarioId: string): Promise<Terminal> {
  const limpo = nome.trim().replace(/\s+/g, ' ');
  const { data, error } = await supabase
    .from('terminais')
    .insert({ cidade_id: cidadeId, tipo, nome: limpo, origem: 'usuario', criado_por_id: usuarioId })
    .select(TERMINAL)
    .single<Terminal>();
  if (!error) return data;
  if (error.code !== '23505') throw error;

  const existente = await supabase
    .from('terminais')
    .select(TERMINAL)
    .eq('cidade_id', cidadeId)
    .eq('tipo', tipo)
    .ilike('nome', limpo.replace(/[%_\\]/g, '\\$&'))
    .limit(1)
    .single<Terminal>();
  if (existente.error) throw existente.error;
  return existente.data;
}

/** "GRU" · "Rodoviária Tietê" · cidade quando não há terminal */
export function rotuloPonta(cidade: Cidade, terminal: Terminal | null): string {
  if (terminal?.codigo) return terminal.codigo;
  return terminal?.nome ?? cidade.nome;
}
