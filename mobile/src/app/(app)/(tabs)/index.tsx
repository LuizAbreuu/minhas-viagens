import { useRouter } from 'expo-router';
import { RefreshControl, StyleSheet, View } from 'react-native';

import { CartaoViagem } from '@/components/cartao-viagem';
import { ThemedText } from '@/components/themed-text';
import { Botao, Cartao, MensagemErro, Rotulo, TelaAba } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useSessao } from '@/ctx/sessao';
import { useViagens } from '@/hooks/use-viagens';
import { situacao } from '@/lib/datas';

const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

export default function Inicio() {
  const router = useRouter();
  const { perfil } = useSessao();
  const { viagens, erro, atualizando, atualizar } = useViagens();

  const ativas = (viagens ?? []).filter(
    (v) => !v.arquivada && situacao(v.data_ida, v.data_volta) !== 'passada'
  );
  // Em andamento primeiro; depois a próxima pela data
  const ordenadas = [...ativas].sort((a, b) => {
    const pa = situacao(a.data_ida, a.data_volta) === 'em_andamento' ? 0 : 1;
    const pb = situacao(b.data_ida, b.data_volta) === 'em_andamento' ? 0 : 1;
    return pa - pb || a.data_ida.localeCompare(b.data_ida);
  });
  const [principal, ...depois] = ordenadas;

  const hoje = new Date();
  const primeiroNome = perfil?.nome.split(' ')[0] ?? '';

  return (
    <TelaAba refreshControl={<RefreshControl refreshing={atualizando} onRefresh={atualizar} />}>
      <View>
        <ThemedText type="small" themeColor="textSecondary">
          {DIAS[hoje.getDay()]}, {hoje.getDate()} {MESES[hoje.getMonth()]}
        </ThemedText>
        <ThemedText type="subtitle">Olá, {primeiroNome}</ThemedText>
      </View>

      <MensagemErro>{erro}</MensagemErro>

      {viagens && !principal && (
        <Cartao style={styles.vazio}>
          <ThemedText type="smallBold" style={{ fontSize: 18 }}>
            Nenhuma viagem programada
          </ThemedText>
          <ThemedText themeColor="textSecondary">
            Cadastre a próxima viagem para ver a contagem regressiva e receber os lembretes.
          </ThemedText>
          <Botao titulo="Criar primeira viagem" onPress={() => router.push('/nova-viagem')} />
        </Cartao>
      )}

      {principal && <CartaoViagem viagem={principal} destaque />}

      {depois.length > 0 && (
        <View style={styles.secao}>
          <Rotulo>Depois</Rotulo>
          {depois.map((v) => (
            <CartaoViagem key={v.id} viagem={v} />
          ))}
        </View>
      )}

      {principal && (
        <Botao titulo="+ Nova viagem" variante="secundario" onPress={() => router.push('/nova-viagem')} />
      )}
    </TelaAba>
  );
}

const styles = StyleSheet.create({
  vazio: { padding: Spacing.four, gap: Spacing.three },
  secao: { gap: Spacing.two },
});
