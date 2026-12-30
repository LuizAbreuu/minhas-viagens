/**
 * Aba Gastos da viagem (wireframe 6): total, por pessoa, por pessoa/dia,
 * barras por categoria e a lista de gastos. Tudo em real; a moeda original
 * aparece em cada gasto.
 */
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Cartao, TituloSecao } from '@/components/ui';
import { Fonts, Marinho, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { diaMes } from '@/lib/datas';
import { formatarBRL, formatarInteiro, formatarMoeda } from '@/lib/dinheiro';
import { resumir, rotuloCategoria, type Gasto } from '@/lib/gastos';
import { nomeParticipante, type Viagem } from '@/lib/viagens';

type Props = {
  viagem: Viagem;
  gastos: Gasto[];
  meuId: string | undefined;
  aoTocar?: (g: Gasto) => void;
};

export function GastosViagem({ viagem, gastos, meuId, aoTocar }: Props) {
  const t = useTheme();
  const r = resumir(gastos, viagem.data_ida, viagem.data_volta);
  const maior = r.porCategoria[0]?.total ?? 0;
  const pagadores = new Map(viagem.participantes.map((p) => [p.usuario_id, nomeParticipante(p, meuId)]));

  return (
    <View style={styles.caixa}>
      <View style={styles.resumo}>
        <ThemedText type="sobrelinha" style={{ color: Marinho.textoSuave }}>
          Total da viagem
        </ThemedText>
        <ThemedText style={styles.total} numberOfLines={1} adjustsFontSizeToFit>
          {formatarBRL(r.total)}
        </ThemedText>
        <View style={styles.numeros}>
          <Numero rotulo="Por pessoa" valor={formatarBRL(r.porPessoa)} />
          <Numero
            rotulo={`Por pessoa/dia · ${r.dias} ${r.dias === 1 ? 'dia' : 'dias'}`}
            valor={formatarBRL(r.porPessoaDia)}
          />
        </View>
        {r.milhas > 0 && (
          <ThemedText type="small" style={{ color: Marinho.textoSuave }}>
            Inclui {formatarInteiro(r.milhas)} milhas/pontos; o total conta só as taxas pagas.
          </ThemedText>
        )}
      </View>

      {r.porCategoria.length > 0 && (
        <View style={styles.secao}>
          <TituloSecao>Por categoria</TituloSecao>
          <Cartao style={{ gap: Spacing.two + 4 }}>
            {r.porCategoria.map((c, i) => (
              <View key={c.categoria} style={styles.categoria}>
                <View style={styles.linha}>
                  <ThemedText type="small" style={{ flex: 1 }}>
                    {rotuloCategoria(c.categoria)}
                  </ThemedText>
                  <ThemedText type="smallBold">{formatarBRL(c.total)}</ThemedText>
                </View>
                <View style={[styles.trilho, { backgroundColor: t.areia }]}>
                  <View
                    style={[
                      styles.barra,
                      { backgroundColor: [t.accent, t.azulForte, t.pessego][i % 3], width: `${maior > 0 ? Math.max(2, (c.total / maior) * 100) : 0}%` },
                    ]}
                  />
                </View>
              </View>
            ))}
          </Cartao>
        </View>
      )}

      {gastos.length > 0 && (
        <View style={styles.secao}>
          <TituloSecao>Lançamentos</TituloSecao>
          <Cartao style={{ paddingVertical: 0, gap: 0 }}>
            {gastos.map((g, i) => (
              <ItemGasto
                key={g.id}
                gasto={g}
                pagador={g.pago_por_id ? pagadores.get(g.pago_por_id) : undefined}
                mostrarPagador={viagem.participantes.length > 1}
                primeiro={i === 0}
                aoTocar={aoTocar}
              />
            ))}
          </Cartao>
        </View>
      )}
    </View>
  );
}

function Numero({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <View style={{ flex: 1 }}>
      <ThemedText type="small" style={{ color: Marinho.textoSuave }}>
        {rotulo}
      </ThemedText>
      <ThemedText type="smallBold" style={{ color: Marinho.texto, fontSize: 15, lineHeight: 20 }}>
        {valor}
      </ThemedText>
    </View>
  );
}

function ItemGasto({
  gasto: g,
  pagador,
  mostrarPagador,
  primeiro,
  aoTocar,
}: {
  gasto: Gasto;
  pagador: string | undefined;
  mostrarPagador: boolean;
  primeiro: boolean;
  aoTocar?: (g: Gasto) => void;
}) {
  const t = useTheme();
  const doRoteiro = !!(g.trecho_id || g.hospedagem_id);
  const detalhes = [
    diaMes(g.data_compra),
    mostrarPagador && pagador ? `pago por ${pagador}` : null,
    g.qtd_pessoas > 1 ? `${g.qtd_pessoas} pessoas` : null,
    doRoteiro ? 'do roteiro' : null,
  ].filter(Boolean);

  const conteudo = (
    <View style={[styles.item, !primeiro && { borderTopWidth: 1, borderColor: t.border }]}>
      <View style={{ flex: 1, gap: 2 }}>
        <ThemedText type="smallBold">
          {rotuloCategoria(g.categoria)}
          {g.descricao ? (
            <ThemedText type="small" themeColor="textSecondary">
              {' '}
              · {g.descricao}
            </ThemedText>
          ) : null}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {detalhes.join(' · ')}
        </ThemedText>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <ThemedText type="smallBold">{formatarBRL(g.valor_brl)}</ThemedText>
        {g.moeda !== 'BRL' && (
          <ThemedText type="small" themeColor="textSecondary">
            {formatarMoeda(g.valor, g.moeda)}
          </ThemedText>
        )}
        {g.milhas != null && (
          <ThemedText type="small" themeColor="textSecondary">
            + {formatarInteiro(g.milhas)} milhas
          </ThemedText>
        )}
      </View>
    </View>
  );

  if (!aoTocar) return conteudo;
  return (
    <Pressable
      onPress={() => aoTocar(g)}
      accessibilityRole="button"
      accessibilityHint={doRoteiro ? 'Abre o item do roteiro para editar' : 'Abre para editar'}
      style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
      {conteudo}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  caixa: { gap: Spacing.four },
  resumo: { gap: Spacing.two, padding: Spacing.three, borderRadius: Radius.lg, backgroundColor: Marinho.fundo },
  total: { color: Marinho.texto, fontFamily: Fonts.forte, fontSize: 34, lineHeight: 42 },
  numeros: { flexDirection: 'row', gap: Spacing.three },
  secao: { gap: Spacing.two },
  categoria: { gap: Spacing.one },
  linha: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  trilho: { height: 4, borderRadius: Radius.pill, overflow: 'hidden' },
  barra: { height: 4, borderRadius: Radius.pill },
  item: { flexDirection: 'row', gap: Spacing.three, paddingVertical: Spacing.three, alignItems: 'flex-start' },
});
