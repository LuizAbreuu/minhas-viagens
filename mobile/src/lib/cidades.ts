/**
 * Busca de cidades (PRD 3.6). Isolada neste módulo para poder trocar o
 * Photon pelo Google Places depois sem mexer nas telas.
 */
import tzlookup from '@photostructure/tz-lookup';

import { supabase } from '@/lib/supabase';

export type CidadeSugestao = {
  placeIdExterno: string; // "osm:R296561"
  nome: string;
  estado: string | null;
  pais: string;
  paisCodigo: string;
  lat: number;
  lng: number;
};

export type Cidade = {
  id: string;
  nome: string;
  estado: string | null;
  pais: string;
  pais_codigo: string;
  fuso_horario: string;
};

type PhotonFeature = {
  geometry: { coordinates: [number, number] };
  properties: {
    osm_type: string;
    osm_id: number;
    osm_value?: string;
    name?: string;
    state?: string;
    country?: string;
    countrycode?: string;
  };
};

const PHOTON_URL = 'https://photon.komoot.io/api/';
const PHOTON_USER_AGENT = 'MinhasViagens/1.0';

// Ordem de preferência: cidades grandes antes de vilarejos
const PESO_TIPO: Record<string, number> = {
  city: 0,
  municipality: 0,
  town: 1,
  administrative: 2,
  village: 3,
  hamlet: 4,
};

/**
 * Sugestões enquanto o usuário digita. Pede mais resultados do que mostra e
 * reordena: o Photon sozinho põe "Floris (EUA)" antes de "Florianópolis".
 */
export async function buscarCidades(texto: string, sinal?: AbortSignal): Promise<CidadeSugestao[]> {
  const q = texto.trim();
  if (q.length < 2) return [];

  const params = new URLSearchParams({
    q,
    limit: '15',
    layer: 'city',
    // Viés para o Brasil (centro aproximado)
    lat: '-15.8',
    lon: '-47.9',
    zoom: '4',
    location_bias_scale: '0.3',
  });
  const resp = await fetch(`${PHOTON_URL}?${params}`, {
    signal: sinal,
    // O Photon recusa (403) o identificador padrão do Android ("okhttp") e pede
    // que cada app se identifique. Só o nome do app, sem dados do usuário.
    headers: { 'User-Agent': PHOTON_USER_AGENT },
  });
  if (!resp.ok) throw new Error(`Busca de cidades falhou (${resp.status})`);
  const json = (await resp.json()) as { features: PhotonFeature[] };

  const normalizar = (s: string) =>
    s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const qn = normalizar(q);

  const vistos = new Set<string>();
  return json.features
    .filter((f) => f.properties.name && f.properties.country && f.properties.countrycode)
    .map((f, posicao) => {
      const p = f.properties;
      const nome = p.name!;
      const comeca = normalizar(nome).startsWith(qn) ? 0 : 1;
      const brasil = p.countrycode === 'BR' ? 0 : 1;
      const tipo = PESO_TIPO[p.osm_value ?? ''] ?? 3;
      return {
        nota: comeca * 100 + tipo * 10 + brasil * 5 + posicao * 0.1,
        sugestao: {
          placeIdExterno: `osm:${p.osm_type}${p.osm_id}`,
          nome,
          estado: p.state ?? null,
          pais: p.country!,
          paisCodigo: p.countrycode!.toUpperCase(),
          lng: f.geometry.coordinates[0],
          lat: f.geometry.coordinates[1],
        },
      };
    })
    .sort((a, b) => a.nota - b.nota)
    .map((x) => x.sugestao)
    .filter((s) => {
      const chave = `${s.nome}|${s.estado}|${s.paisCodigo}`;
      if (vistos.has(chave)) return false;
      vistos.add(chave);
      return true;
    })
    .slice(0, 8);
}

/**
 * Garante a cidade na tabela `cidades` (cache) e devolve o id.
 * O fuso horário é calculado aqui, porque o Photon não informa.
 */
export async function salvarCidade(s: CidadeSugestao): Promise<Cidade> {
  const { error: erroInsert } = await supabase.from('cidades').upsert(
    {
      place_id_externo: s.placeIdExterno,
      nome: s.nome,
      estado: s.estado,
      pais: s.pais,
      pais_codigo: s.paisCodigo,
      fuso_horario: tzlookup(s.lat, s.lng),
      lat: s.lat,
      lng: s.lng,
    },
    { onConflict: 'place_id_externo', ignoreDuplicates: true }
  );
  if (erroInsert) throw erroInsert;

  const { data, error } = await supabase
    .from('cidades')
    .select('id, nome, estado, pais, pais_codigo, fuso_horario')
    .eq('place_id_externo', s.placeIdExterno)
    .single();
  if (error) throw error;
  return data;
}

/** "Florianópolis, SC" · "Lisboa, Portugal" */
export function rotuloCidade(c: { nome: string; estado: string | null; pais: string; pais_codigo?: string; paisCodigo?: string }): string {
  const codigo = c.pais_codigo ?? c.paisCodigo;
  if (codigo === 'BR' && c.estado) return `${c.nome}, ${siglaUF(c.estado)}`;
  return `${c.nome}, ${c.pais}`;
}

const UFS: Record<string, string> = {
  Acre: 'AC', Alagoas: 'AL', Amapá: 'AP', Amazonas: 'AM', Bahia: 'BA', Ceará: 'CE',
  'Distrito Federal': 'DF', 'Espírito Santo': 'ES', Goiás: 'GO', Maranhão: 'MA',
  'Mato Grosso': 'MT', 'Mato Grosso do Sul': 'MS', 'Minas Gerais': 'MG', Pará: 'PA',
  Paraíba: 'PB', Paraná: 'PR', Pernambuco: 'PE', Piauí: 'PI', 'Rio de Janeiro': 'RJ',
  'Rio Grande do Norte': 'RN', 'Rio Grande do Sul': 'RS', Rondônia: 'RO', Roraima: 'RR',
  'Santa Catarina': 'SC', 'São Paulo': 'SP', Sergipe: 'SE', Tocantins: 'TO',
};

function siglaUF(estado: string): string {
  return UFS[estado] ?? estado;
}
