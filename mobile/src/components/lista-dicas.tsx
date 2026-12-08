import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Cartao, Rotulo } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { rotuloCidade } from '@/lib/cidades';
import { agruparPorCidade, rotuloCategoriaDica, rotuloPreco, type CategoriaDica, type Dica } from '@/lib/dicas';

type DicaBasica = { titulo: string; descricao: string | null; categoria: CategoriaDica; faixa_preco: number | null };

/** Cartão de uma dica. "Evite isso" ganha destaque próprio. children = ações/selos abaixo do texto. */
export function CartaoDica({
  dica,
  autorNome,
  aoTocar,
  children,
}: {
  dica: DicaBasica;
  autorNome?: string | null;
  aoTocar?: () => void;
  children?: ReactNode;
}) {
  const t = useTheme();
  const evite = dica.categoria === 'evite';
  const detalhes = [rotuloCategoriaDica(dica.categoria), rotuloPreco(dica.faixa_preco), autorNome]
    .filter(Boolean)
    .join(' · ');

  const conteudo = (
    <Cartao style={[styles.cartao, evite && { borderColor: t.danger, borderWidth: 1 }]}>
      <ThemedText type="smallBold" style={styles.titulo}>
        {evite ? `⚠️ ${dica.titulo}` : dica.titulo}
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary" style={evite ? { color: t.danger } : undefined}>
        {detalhes}
      </ThemedText>
      {dica.descricao ? <ThemedText type="small">{dica.descricao}</ThemedText> : null}
      {children}
    </Cartao>
  );

  if (!aoTocar) return conteudo;
  return (
    <Pressable onPress={aoTocar} accessibilityRole="button" style={({ pressed }) => pressed && { opacity: 0.7 }}>
      {conteudo}
    </Pressable>
  );
}

/** Dicas agrupadas por cidade. */
export function ListaDicas({
  dicas,
  mostrarAutor,
  aoTocar,
}: {
  dicas: Dica[];
  mostrarAutor?: boolean;
  aoTocar?: (d: Dica) => void;
}) {
  return (
    <View style={styles.lista}>
      {agruparPorCidade(dicas).map((g) => (
        <View key={g.cidade.id} style={styles.grupo}>
          <Rotulo>{`${rotuloCidade(g.cidade)} (${g.dicas.length})`}</Rotulo>
          {g.dicas.map((d) => (
            <CartaoDica
              key={d.id}
              dica={d}
              autorNome={mostrarAutor ? d.autor?.nome : null}
              aoTocar={aoTocar ? () => aoTocar(d) : undefined}
            />
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  lista: { gap: Spacing.four },
  grupo: { gap: Spacing.two },
  cartao: { gap: Spacing.one },
  titulo: { fontSize: 17 },
});
