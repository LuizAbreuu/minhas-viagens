import { Share, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Botao, Cartao, Rotulo } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useSessao } from '@/ctx/sessao';
import { formatarCodigo } from '@/lib/amigos';

/** Cartão com o código de amigo e o botão de compartilhar (WhatsApp etc.). */
export function CodigoAmigo() {
  const { perfil } = useSessao();
  if (!perfil?.codigo_amigo) return null;
  const codigo = formatarCodigo(perfil.codigo_amigo);

  function compartilhar() {
    Share.share({
      message: `Me adiciona como amigo no Minhas Viagens! Meu código é ${codigo} (Amigos > Adicionar amigo).`,
    });
  }

  return (
    <Cartao style={styles.cartao}>
      <Rotulo>Seu código de amigo</Rotulo>
      <View style={styles.linha}>
        <ThemedText type="subtitle" selectable style={styles.codigo}>
          {codigo}
        </ThemedText>
        <Botao titulo="Compartilhar" variante="secundario" onPress={compartilhar} />
      </View>
      <ThemedText type="small" themeColor="textSecondary">
        Quem tiver esse código (ou seu e-mail) pode te mandar um pedido de amizade.
      </ThemedText>
    </Cartao>
  );
}

const styles = StyleSheet.create({
  cartao: { gap: Spacing.two },
  linha: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.two },
  codigo: { letterSpacing: 2, fontVariant: ['tabular-nums'] },
});
