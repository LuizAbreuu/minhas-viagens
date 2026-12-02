/**
 * Campos dos formulários de trecho e hospedagem: cidade, terminal, data,
 * hora e o bloco de valor (que vira gasto automaticamente).
 */
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Switch, View } from 'react-native';

import { BuscaCidade } from '@/components/busca-cidade';
import { CampoMoeda, Conversao, resolverCotacao } from '@/components/campo-moeda';
import { ThemedText } from '@/components/themed-text';
import { Botao, Campo, Cartao, Chips, Contador, MensagemErro, Rotulo } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { paraReais } from '@/lib/cambio';
import { rotuloCidade, salvarCidade, type Cidade } from '@/lib/cidades';
import { dataBR, hojeISO, lerDataBR, somarDias, type DataISO } from '@/lib/datas';
import { cotacaoParaCampo, formatarMoeda, lerInteiro, lerValor, valorParaCampo } from '@/lib/dinheiro';
import { normalizarHora } from '@/lib/fuso';
import { mensagemDeErro } from '@/lib/supabase';
import {
  ROTULO_TERMINAL,
  buscarTerminais,
  criarTerminal,
  type Terminal,
  type TipoTerminal,
  type Valor,
} from '@/lib/roteiro';

export function Secao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <View style={styles.secao}>
      <Rotulo>{titulo}</Rotulo>
      {children}
    </View>
  );
}

function Selecionado({ titulo, detalhe, aoTrocar }: { titulo: string; detalhe?: string; aoTrocar: () => void }) {
  return (
    <Cartao style={styles.selecionado}>
      <View style={{ flex: 1 }}>
        <ThemedText type="smallBold" style={{ fontSize: 16 }}>
          {titulo}
        </ThemedText>
        {detalhe ? (
          <ThemedText type="small" themeColor="textSecondary">
            {detalhe}
          </ThemedText>
        ) : null}
      </View>
      <Botao titulo="Trocar" variante="texto" onPress={aoTrocar} />
    </Cartao>
  );
}

// ---------------------------------------------------------------------------

/** Cidade já salva no catálogo (a sugestão do Photon é gravada ao escolher). */
export function CampoCidade({
  valor,
  aoMudar,
  rotuloAcessivel,
}: {
  valor: Cidade | null;
  aoMudar: (c: Cidade | null) => void;
  rotuloAcessivel: string;
}) {
  const t = useTheme();
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  if (valor) return <Selecionado titulo={rotuloCidade(valor)} aoTrocar={() => aoMudar(null)} />;
  if (salvando) return <ActivityIndicator color={t.accent} style={{ alignSelf: 'flex-start' }} />;

  return (
    <View style={{ gap: Spacing.one }}>
      <BuscaCidade
        rotuloAcessivel={rotuloAcessivel}
        aoEscolher={async (s) => {
          setSalvando(true);
          setErro(null);
          try {
            aoMudar(await salvarCidade(s));
          } catch (e) {
            setErro(mensagemDeErro(e));
          } finally {
            setSalvando(false);
          }
        }}
      />
      <MensagemErro>{erro}</MensagemErro>
    </View>
  );
}

// ---------------------------------------------------------------------------

/** Terminal opcional dentro da cidade; se não achar, cadastra o texto digitado. */
export function CampoTerminal({
  cidade,
  tipo,
  valor,
  aoMudar,
  usuarioId,
}: {
  cidade: Cidade;
  tipo: TipoTerminal;
  valor: Terminal | null;
  aoMudar: (t: Terminal | null) => void;
  usuarioId: string;
}) {
  const t = useTheme();
  const [texto, setTexto] = useState('');
  // resultado e o texto que o gerou (para não oferecer "Usar" antes da busca terminar)
  const [busca, setBusca] = useState<{ texto: string; lista: Terminal[] }>({ texto: '\0', lista: [] });
  const [aberto, setAberto] = useState(false);
  const [criando, setCriando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const rotulo = ROTULO_TERMINAL[tipo];
  const aeroporto = tipo === 'aeroporto';
  const lista = busca.lista;

  useEffect(() => {
    if (!aberto) return;
    let ativo = true;
    const timer = setTimeout(() => {
      buscarTerminais(cidade.id, tipo, texto)
        .then((r) => ativo && setBusca({ texto, lista: r }))
        .catch((e) => ativo && setErro(mensagemDeErro(e)));
    }, 250);
    return () => {
      ativo = false;
      clearTimeout(timer);
    };
  }, [aberto, cidade.id, tipo, texto]);

  if (valor) {
    return (
      <Selecionado
        titulo={valor.codigo ? `${valor.codigo} · ${valor.nome}` : valor.nome}
        detalhe={valor.municipio ? `${rotulo} · ${valor.municipio}` : rotulo}
        aoTrocar={() => {
          aoMudar(null);
          setAberto(true);
        }}
      />
    );
  }

  if (!aberto) {
    return (
      <Botao
        titulo={`+ ${rotulo} (opcional)`}
        variante="texto"
        style={{ alignSelf: 'flex-start', paddingHorizontal: 0 }}
        onPress={() => setAberto(true)}
      />
    );
  }

  const digitado = texto.trim();
  const buscaAtual = busca.texto === texto;
  // Aeroporto: só cadastra à mão o que a base não tem. Outros: se não houver um com o mesmo nome.
  const podeCriar =
    digitado.length >= 2 &&
    buscaAtual &&
    (aeroporto ? lista.length === 0 : !lista.some((x) => x.nome.toLowerCase() === digitado.toLowerCase()));

  return (
    <View style={{ gap: Spacing.two }}>
      <Campo
        value={texto}
        onChangeText={setTexto}
        placeholder={aeroporto ? 'Código ou nome do aeroporto (ex.: GRU)' : `${rotulo} em ${cidade.nome}`}
        autoCorrect={false}
        autoCapitalize={aeroporto ? 'characters' : 'sentences'}
        autoFocus
        accessibilityLabel={aeroporto ? `Aeroporto perto de ${cidade.nome}` : `${rotulo} em ${cidade.nome}`}
      />
      <MensagemErro>{erro}</MensagemErro>
      {aeroporto && !digitado && buscaAtual && lista.length > 0 && (
        <ThemedText type="small" themeColor="textSecondary">
          Aeroportos perto de {cidade.nome}
        </ThemedText>
      )}
      {lista.map((x) => {
        const detalhes = [x.municipio, x.distancia_km != null ? `${x.distancia_km} km` : null].filter(Boolean);
        return (
          <Pressable
            key={x.id}
            onPress={() => aoMudar(x)}
            accessibilityRole="button"
            style={({ pressed }) => [styles.opcao, { borderColor: t.border, opacity: pressed ? 0.6 : 1 }]}>
            <ThemedText type="smallBold">{x.codigo ? `${x.codigo} · ${x.nome}` : x.nome}</ThemedText>
            {detalhes.length > 0 && (
              <ThemedText type="small" themeColor="textSecondary">
                {detalhes.join(' · ')}
              </ThemedText>
            )}
          </Pressable>
        );
      })}
      {podeCriar && (
        <Botao
          titulo={`Usar "${digitado}"`}
          variante="secundario"
          carregando={criando}
          onPress={async () => {
            setCriando(true);
            setErro(null);
            try {
              aoMudar(await criarTerminal(cidade.id, tipo, digitado, usuarioId));
            } catch (e) {
              setErro(mensagemDeErro(e));
            } finally {
              setCriando(false);
            }
          }}
        />
      )}
      <Botao
        titulo="Sem terminal"
        variante="texto"
        style={{ alignSelf: 'flex-start', paddingHorizontal: 0 }}
        onPress={() => {
          setAberto(false);
          setTexto('');
        }}
      />
    </View>
  );
}

// ---------------------------------------------------------------------------

/** Atalhos de data + "Outra data" com campo DD/MM/AAAA. */
export function CampoData({
  valor,
  aoMudar,
  atalhos,
  rotuloAcessivel,
}: {
  valor: DataISO | null;
  aoMudar: (d: DataISO | null) => void;
  atalhos: { rotulo: string; data: DataISO }[];
  rotuloAcessivel: string;
}) {
  const ehAtalho = !!valor && atalhos.some((a) => a.data === valor);
  const [outra, setOutra] = useState(!!valor && !ehAtalho);
  const [texto, setTexto] = useState(valor && !ehAtalho ? dataBR(valor) : '');
  const invalida = outra && texto.length >= 10 && !lerDataBR(texto);

  const opcoes = [
    ...atalhos.map((a) => ({ valor: a.data, rotulo: a.rotulo })),
    { valor: 'outra', rotulo: 'Outra data' },
  ];

  return (
    <View style={{ gap: Spacing.two }}>
      <Chips
        opcoes={opcoes}
        valor={outra ? 'outra' : valor}
        aoMudar={(v) => {
          if (v === 'outra') {
            setOutra(true);
            aoMudar(lerDataBR(texto));
          } else {
            setOutra(false);
            aoMudar(v);
          }
        }}
      />
      {outra && (
        <>
          <Campo
            value={texto}
            onChangeText={(s) => {
              const m = mascaraData(s);
              setTexto(m);
              aoMudar(lerDataBR(m));
            }}
            placeholder="DD/MM/AAAA"
            keyboardType="number-pad"
            maxLength={10}
            autoFocus
            accessibilityLabel={rotuloAcessivel}
          />
          <MensagemErro>{invalida ? 'Data inválida.' : null}</MensagemErro>
        </>
      )}
    </View>
  );
}

function mascaraData(s: string): string {
  const d = s.replace(/\D/g, '').slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
}

/** Atalhos da data da compra: hoje, 1 semana, 1 mês. */
export function atalhosCompra(): { rotulo: string; data: DataISO }[] {
  const hoje = hojeISO();
  return [
    { rotulo: 'Hoje', data: hoje },
    { rotulo: 'Há 1 semana', data: somarDias(hoje, -7) },
    { rotulo: 'Há 1 mês', data: somarDias(hoje, -30) },
  ];
}

export function CampoHora({
  valor,
  aoMudar,
  rotuloAcessivel,
  placeholder = '00:00',
}: {
  valor: string;
  aoMudar: (s: string) => void;
  rotuloAcessivel: string;
  placeholder?: string;
}) {
  const invalida = valor.replace(/\D/g, '').length >= 3 && !normalizarHora(valor);
  return (
    <View style={{ gap: Spacing.one }}>
      <Campo
        value={valor}
        onChangeText={(s) => {
          const d = s.replace(/\D/g, '').slice(0, 4);
          aoMudar(d.length > 2 ? `${d.slice(0, 2)}:${d.slice(2)}` : d);
        }}
        placeholder={placeholder}
        keyboardType="number-pad"
        maxLength={5}
        style={{ width: 110 }}
        accessibilityLabel={rotuloAcessivel}
      />
      <MensagemErro>{invalida ? 'Hora inválida.' : null}</MensagemErro>
    </View>
  );
}

// ---------------------------------------------------------------------------

export type EstadoValor = {
  valorTexto: string;
  moeda: string;
  /** só usada em moeda sem PTAX (ou PTAX fora do ar) */
  cotacaoTexto: string;
  comMilhas: boolean;
  milhasTexto: string;
  dataCompra: DataISO | null;
  qtdPessoas: number;
};

export function estadoDoValor(v: Valor | null, pessoasPadrao: number): EstadoValor {
  return {
    valorTexto: valorParaCampo(v?.valor ?? null),
    moeda: v?.valor != null ? v.moeda : 'BRL',
    cotacaoTexto: cotacaoParaCampo(v?.cotacao ?? null),
    comMilhas: v?.milhas != null,
    milhasTexto: v?.milhas != null ? String(v.milhas) : '',
    dataCompra: v?.data_compra ?? null,
    qtdPessoas: v?.qtd_pessoas ?? Math.max(1, pessoasPadrao),
  };
}

/**
 * Estado do formulário → colunas, já com a cotação (PTAX da data da compra).
 * Quem pagou: mantém o original ou usa o usuário atual. Lança erro legível.
 */
export async function valorDoEstado(e: EstadoValor, pagoPorId: string | null): Promise<Valor> {
  const valor = lerValor(e.valorTexto);
  const vazio = {
    valor: null,
    moeda: 'BRL',
    cotacao: null,
    cotacao_data: null,
    valor_brl: null,
    milhas: null,
    data_compra: null,
    qtd_pessoas: e.qtdPessoas,
    pago_por_id: pagoPorId,
  };
  if (valor == null || !e.dataCompra) return vazio;

  const c = await resolverCotacao(e.moeda, e.dataCompra, e.cotacaoTexto);
  return {
    valor,
    moeda: e.moeda,
    cotacao: c?.cotacao ?? null,
    cotacao_data: c?.cotacao_data ?? null,
    valor_brl: c ? paraReais(valor, c.cotacao) : valor,
    milhas: e.comMilhas ? lerInteiro(e.milhasTexto) : null,
    data_compra: e.dataCompra,
    qtd_pessoas: e.qtdPessoas,
    pago_por_id: pagoPorId,
  };
}

/** Valida o bloco de valor. Devolve a mensagem de erro, ou null se ok. */
export function erroDoValor(v: EstadoValor): string | null {
  const vazio = !v.valorTexto.trim();
  if (vazio && !v.comMilhas) return null;
  if (vazio) return 'Informe as taxas pagas (pode ser 0).';
  if (lerValor(v.valorTexto) == null) return 'Valor inválido. Use, por exemplo, 1.234,56.';
  if (v.comMilhas && !lerInteiro(v.milhasTexto)) return 'Informe quantas milhas foram usadas.';
  if (!v.dataCompra) return 'A data da compra é obrigatória quando há valor.';
  return null;
}

/**
 * Valor pago, milhas/pontos, data da compra e para quantas pessoas.
 * Vira gasto automaticamente (o gatilho do banco cuida disso).
 */
export function CamposValor({
  estado,
  aoMudar,
  rotuloMilhas,
  porNoite,
}: {
  estado: EstadoValor;
  aoMudar: (e: EstadoValor) => void;
  /** "milhas" no trecho, "pontos" na hospedagem */
  rotuloMilhas: 'milhas' | 'pontos';
  /** número de noites, para mostrar o valor por noite */
  porNoite?: number;
}) {
  const t = useTheme();
  const mudar = (p: Partial<EstadoValor>) => aoMudar({ ...estado, ...p });
  const valor = lerValor(estado.valorTexto);
  const temValor = !!estado.valorTexto.trim() || estado.comMilhas;

  return (
    <View style={{ gap: Spacing.three }}>
      <View style={styles.linha}>
        <ThemedText style={{ flex: 1 }}>Paguei com {rotuloMilhas}</ThemedText>
        <Switch
          value={estado.comMilhas}
          onValueChange={(comMilhas) => mudar({ comMilhas })}
          trackColor={{ true: t.accent }}
          accessibilityLabel={`Paguei com ${rotuloMilhas}`}
        />
      </View>

      {estado.comMilhas && (
        <Campo
          value={estado.milhasTexto}
          onChangeText={(s) => mudar({ milhasTexto: s.replace(/\D/g, '') })}
          placeholder={`Quantas ${rotuloMilhas}`}
          keyboardType="number-pad"
          accessibilityLabel={`Quantidade de ${rotuloMilhas}`}
        />
      )}

      <CampoMoeda moeda={estado.moeda} aoMudar={(moeda) => mudar({ moeda })} />
      <View style={styles.valor}>
        <ThemedText type="smallBold" themeColor="textSecondary" style={{ fontSize: 17 }}>
          {estado.moeda === 'BRL' ? 'R$' : estado.moeda}
        </ThemedText>
        <Campo
          value={estado.valorTexto}
          onChangeText={(valorTexto) => mudar({ valorTexto })}
          placeholder={estado.comMilhas ? 'Taxas pagas' : 'Valor total (opcional)'}
          keyboardType="decimal-pad"
          style={{ flex: 1 }}
          accessibilityLabel={estado.comMilhas ? 'Taxas pagas' : 'Valor total'}
        />
      </View>
      {porNoite && porNoite > 0 && valor != null ? (
        <ThemedText type="small" themeColor="textSecondary">
          {formatarMoeda(valor / porNoite, estado.moeda)} por noite · {porNoite} {porNoite === 1 ? 'noite' : 'noites'}
        </ThemedText>
      ) : null}

      {temValor && (
        <>
          <ThemedText type="smallBold">Quando você comprou?</ThemedText>
          <CampoData
            valor={estado.dataCompra}
            aoMudar={(dataCompra) => mudar({ dataCompra })}
            atalhos={atalhosCompra()}
            rotuloAcessivel="Data da compra"
          />
          <Conversao
            valorTexto={estado.valorTexto}
            moeda={estado.moeda}
            data={estado.dataCompra}
            cotacaoTexto={estado.cotacaoTexto}
            aoMudarCotacao={(cotacaoTexto) => mudar({ cotacaoTexto })}
          />

          <View style={styles.linha}>
            <ThemedText style={{ flex: 1 }}>Valor cobre quantas pessoas</ThemedText>
            <Contador
              valor={estado.qtdPessoas}
              aoMudar={(qtdPessoas) => mudar({ qtdPessoas })}
              rotulo="pessoas"
            />
          </View>
        </>
      )}

      <ThemedText type="small" themeColor="textSecondary">
        O valor entra nos gastos da viagem automaticamente, convertido para real.
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  secao: { gap: Spacing.two },
  selecionado: { flexDirection: 'row', alignItems: 'center', paddingVertical: Spacing.two },
  opcao: { paddingVertical: Spacing.two, borderBottomWidth: StyleSheet.hairlineWidth },
  linha: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  valor: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
});
