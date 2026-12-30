import { useRouter } from 'expo-router';
import { Alert, StyleSheet, View } from 'react-native';

import { CodigoAmigo } from '@/components/codigo-amigo';
import { IconeCaixa } from '@/components/icone';
import { ThemedText } from '@/components/themed-text';
import { Avatar, Cabecalho, Cartao, CartaoLista, Linha, TelaAba, TituloSecao } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useSessao } from '@/ctx/sessao';

export default function Perfil() {
  const router = useRouter();
  const { perfil, sair } = useSessao();

  function confirmarSaida() {
    Alert.alert('Sair da conta?', 'Para entrar de novo, use seu e-mail e sua senha.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Sair', style: 'destructive', onPress: sair },
    ]);
  }

  return (
    <TelaAba>
      <Cabecalho titulo="Perfil" />
      <Cartao style={styles.cartao}>
        <Avatar nome={perfil?.nome ?? ''} tamanho={64} />
        <View style={styles.nome}>
          <ThemedText type="secao">{perfil?.nome}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {perfil?.email}
          </ThemedText>
        </View>
      </Cartao>
      <CodigoAmigo />
      <TituloSecao>Preferências</TituloSecao>
      <CartaoLista>
        <Linha
          inicio={<IconeCaixa nome="sino" />}
          titulo="Notificações"
          detalhe="Lembretes de viagem e check-in"
          onPress={() => router.push('/notificacoes')}
        />
        <Linha inicio={<IconeCaixa nome="sair" fundo="areia" />} titulo="Sair" onPress={confirmarSaida} />
      </CartaoLista>
      <ThemedText type="small" themeColor="textSecondary">
        Editar perfil e meus dados (LGPD) chegam nas próximas entregas.
      </ThemedText>
    </TelaAba>
  );
}

const styles = StyleSheet.create({
  cartao: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  nome: { flex: 1, minWidth: 0, gap: 2 },
});
