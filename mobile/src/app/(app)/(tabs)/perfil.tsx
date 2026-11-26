import { Alert, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Botao, Cartao, Rotulo, TelaAba } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useSessao } from '@/ctx/sessao';

export default function Perfil() {
  const { perfil, sair } = useSessao();

  function confirmarSaida() {
    Alert.alert('Sair da conta?', 'Você vai precisar de um novo código para entrar de novo.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Sair', style: 'destructive', onPress: sair },
    ]);
  }

  return (
    <TelaAba>
      <ThemedText type="subtitle">Perfil</ThemedText>
      <Cartao style={styles.cartao}>
        <Rotulo>Nome</Rotulo>
        <ThemedText>{perfil?.nome}</ThemedText>
        <Rotulo>E-mail</Rotulo>
        <ThemedText>{perfil?.email}</ThemedText>
      </Cartao>
      <ThemedText type="small" themeColor="textSecondary">
        Editar perfil, notificações e meus dados (LGPD) chegam nas próximas entregas.
      </ThemedText>
      <Botao titulo="Sair" variante="secundario" onPress={confirmarSaida} />
    </TelaAba>
  );
}

const styles = StyleSheet.create({
  cartao: { gap: Spacing.two },
});
