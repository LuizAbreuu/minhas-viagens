import { Share, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Botao, Cartao } from '@/components/ui';
import { Fonts, Spacing } from '@/constants/theme';
import { useSessao } from '@/ctx/sessao';
import { useTheme } from '@/hooks/use-theme';
import { formatarCodigo } from '@/lib/amigos';

/** Cartão com o código de amigo e o botão de compartilhar (WhatsApp etc.). */
export function CodigoAmigo() {
  const t = useTheme();
  const { perfil } = useSessao();
  if (!perfil?.codigo_amigo) return null;
  const codigo = formatarCodigo(perfil.codigo_amigo);

  function compartilhar() {
    Share.share({
      message: `Me adiciona como amigo no Minhas Viagens! Meu código é ${codigo} (Amigos > Adicionar amigo).`,
    });
  }

  return (
    <Cartao style={[styles.cartao, { backgroundColor: t.backgroundSelected, borderColor: t.backgroundSelected }]}>
      <ThemedText type="sobrelinha">Meu código de amigo</ThemedText>
      <View style={styles.linha}>
        <ThemedText selectable style={styles.codigo}>
          {codigo}
        </ThemedText>
        <Botao titulo="Compartilhar" variante="secundario" style={styles.botao} onPress={compartilhar} />
      </View>
      <ThemedText type="small" themeColor="textSecondary">
        Quem tiver esse código (ou seu e-mail) pode te mandar um pedido de amizade.
      </ThemedText>
    </Cartao>
  );
}

const styles = StyleSheet.create({
  cartao: { gap: Spacing.two },
  linha: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.two },
  codigo: { fontFamily: Fonts.forte, fontSize: 24, lineHeight: 32, letterSpacing: 1 },
  botao: { minHeight: 40, borderWidth: 0 },
});
