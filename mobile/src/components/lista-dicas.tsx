import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Avatar, Cartao, TituloSecao } from '@/components/ui';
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
  const detalhes = [rotuloCategoriaDica(dica.categoria), rotuloPreco(dica.faixa_preco)].filter(Boolean).join(' · ');

  const conteudo = (
    <Cartao style={[styles.cartao, evite && { borderColor: t.danger }]}>
      <View style={styles.autor}>
        {autorNome ? <Avatar nome={autorNome} tamanho={30} /> : null}
        <View style={{ flex: 1 }}>
          <ThemedText type="sobrelinha" themeColor={evite ? 'danger' : 'ferrugem'}>
            {detalhes}
          </ThemedText>
          {autorNome ? (
            <ThemedText type="small" themeColor="textSecondary">
              {autorNome}
            </ThemedText>
          ) : null}
        </View>
      </View>
      <ThemedText type="smallBold" style={styles.titulo}>
        {evite ? `⚠️ ${dica.titulo}` : dica.titulo}
      </ThemedText>
      {dica.descricao ? (
        <ThemedText themeColor="textSecondary" style={styles.descricao}>
          {dica.descricao}
        </ThemedText>
      ) : null}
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
          <TituloSecao detalhe={`${g.dicas.length} ${g.dicas.length === 1 ? 'dica' : 'dicas'}`}>
            {rotuloCidade(g.cidade)}
          </TituloSecao>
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
  cartao: { gap: Spacing.two },
  autor: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  titulo: { fontSize: 16, lineHeight: 22 },
  descricao: { fontSize: 13, lineHeight: 18 },
});
