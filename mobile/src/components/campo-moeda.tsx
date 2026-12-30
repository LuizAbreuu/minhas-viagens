/**
 * Seletor de moeda + conversão para real (wireframe 5: "≈ R$ … · PTAX de dd/mm").
 * Moedas sem PTAX, ou PTAX fora do ar: o usuário informa a cotação.
 */
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Botao, Campo, Chips } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { MOEDAS, buscarPtax, lerCotacao, paraReais, temPtax, type Cotacao } from '@/lib/cambio';
import { diaMes, type DataISO } from '@/lib/datas';
import { formatarBRL, lerValor } from '@/lib/dinheiro';

export function CampoMoeda({ moeda, aoMudar }: { moeda: string; aoMudar: (m: string) => void }) {
  const [todas, setTodas] = useState(!MOEDAS.find((m) => m.codigo === moeda)?.comum);
  const lista = todas ? MOEDAS : MOEDAS.filter((m) => m.comum);
  return (
    <View style={{ gap: Spacing.two }}>
      <Chips
        opcoes={lista.map((m) => ({ valor: m.codigo, rotulo: m.codigo }))}
        valor={moeda}
        aoMudar={aoMudar}
      />
      {!todas && (
        <Botao
          titulo="Outras moedas"
          variante="texto"
          style={{ alignSelf: 'flex-start', paddingHorizontal: 0 }}
          onPress={() => setTodas(true)}
        />
      )}
    </View>
  );
}

type EstadoCotacao = { cotacao: Cotacao | null; carregando: boolean; falhou: boolean };

/** Busca a PTAX enquanto o usuário preenche (moeda com PTAX e data definida). */
export function useCotacao(moeda: string, data: DataISO | null): EstadoCotacao {
  const usaPtax = moeda !== 'BRL' && temPtax(moeda) && !!data;
  const [estado, setEstado] = useState<{ chave: string; cotacao: Cotacao | null; falhou: boolean } | null>(null);
  const chave = `${moeda}|${data}`;

  useEffect(() => {
    if (!usaPtax || !data) return;
    const c = new AbortController();
    buscarPtax(moeda, data, c.signal)
      .then((cotacao) => setEstado({ chave, cotacao, falhou: false }))
      .catch((e) => {
        if ((e as Error).name !== 'AbortError') setEstado({ chave, cotacao: null, falhou: true });
      });
    return () => c.abort();
  }, [usaPtax, moeda, data, chave]);

  if (!usaPtax) return { cotacao: null, carregando: false, falhou: false };
  if (estado?.chave !== chave) return { cotacao: null, carregando: true, falhou: false };
  return { cotacao: estado.cotacao, carregando: false, falhou: estado.falhou };
}

/** Linha de conversão, ou o campo de cotação manual quando não há PTAX. */
export function Conversao({
  valorTexto,
  moeda,
  data,
  cotacaoTexto,
  aoMudarCotacao,
  cor,
}: {
  valorTexto: string;
  moeda: string;
  data: DataISO | null;
  cotacaoTexto: string;
  aoMudarCotacao: (s: string) => void;
  /** Cor do texto, quando fica sobre uma superfície escura */
  cor?: string;
}) {
  const t = useTheme();
  const estilo = cor ? { color: cor } : undefined;
  const { cotacao, carregando, falhou } = useCotacao(moeda, data);
  if (moeda === 'BRL') return null;

  const valor = lerValor(valorTexto);
  const manual = !temPtax(moeda) || falhou;

  if (!manual) {
    if (!data) {
      return (
        <ThemedText type="small" themeColor="textSecondary" style={estilo}>
          Escolha a data para ver a cotação.
        </ThemedText>
      );
    }
    if (carregando) return <ActivityIndicator color={cor ?? t.accent} style={{ alignSelf: 'flex-start' }} />;
    if (!cotacao) return null;
    return (
      <ThemedText type="small" themeColor="textSecondary" style={estilo}>
        {valor != null ? `≈ ${formatarBRL(paraReais(valor, cotacao.cotacao))} · ` : ''}
        PTAX de {diaMes(cotacao.data)} (1 {moeda} = {formatarBRL(cotacao.cotacao)})
      </ThemedText>
    );
  }

  const c = lerCotacao(cotacaoTexto);
  return (
    <View style={{ gap: Spacing.one }}>
      <ThemedText type="small" themeColor="textSecondary" style={estilo}>
        {falhou
          ? 'Não foi possível buscar a PTAX agora. Informe a cotação que você pagou:'
          : `O Banco Central não publica PTAX para ${moeda}. Informe a cotação que você pagou:`}
      </ThemedText>
      <View style={styles.linha}>
        <ThemedText type="smallBold" style={estilo}>1 {moeda} = R$</ThemedText>
        <Campo
          value={cotacaoTexto}
          onChangeText={aoMudarCotacao}
          placeholder="0,0000"
          keyboardType="decimal-pad"
          style={{ flex: 1 }}
          accessibilityLabel={`Cotação de 1 ${moeda} em reais`}
        />
      </View>
      {valor != null && c != null && (
        <ThemedText type="small" themeColor="textSecondary" style={estilo}>
          ≈ {formatarBRL(paraReais(valor, c))}
        </ThemedText>
      )}
    </View>
  );
}

/**
 * Cotação para gravar. null em reais. Lança erro com mensagem legível quando
 * falta a cotação manual.
 */
export async function resolverCotacao(
  moeda: string,
  data: DataISO,
  cotacaoTexto: string
): Promise<{ cotacao: number; cotacao_data: DataISO } | null> {
  if (moeda === 'BRL') return null;
  if (temPtax(moeda)) {
    try {
      const c = await buscarPtax(moeda, data);
      return { cotacao: c.cotacao, cotacao_data: c.data };
    } catch {
      // cai para a cotação manual
    }
  }
  const manual = lerCotacao(cotacaoTexto);
  if (manual == null) throw new Error(`Informe a cotação de 1 ${moeda} em reais.`);
  return { cotacao: manual, cotacao_data: data };
}

const styles = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
});
