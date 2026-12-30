/**
 * Início: contagem da próxima viagem e próximos compromissos. Durante a
 * viagem, mostra também a hospedagem de hoje e o atalho + Gasto.
 */
import { useRouter } from 'expo-router';
import { RefreshControl, StyleSheet, View } from 'react-native';

import { CartaoViagem } from '@/components/cartao-viagem';
import { ProximosCompromissos } from '@/components/proximos-compromissos';
import { ThemedText } from '@/components/themed-text';
import { Avatar, Botao, Cartao, MensagemErro, TelaAba } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useSessao } from '@/ctx/sessao';
import { useRoteiro } from '@/hooks/use-roteiro';
import { useViagens } from '@/hooks/use-viagens';
import { MESES_LONGOS, situacao } from '@/lib/datas';

const DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];

export default function Inicio() {
  const router = useRouter();
  const { perfil, sessao } = useSessao();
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
  const { roteiro, erro: erroRoteiro, recarregar } = useRoteiro(principal?.id);

  const emViagem = !!principal && situacao(principal.data_ida, principal.data_volta) === 'em_andamento';
  const meuPapel = principal?.participantes.find((p) => p.usuario_id === sessao?.user.id)?.papel;
  const podeEditar = meuPapel === 'dono' || meuPapel === 'editor';

  async function atualizarTudo() {
    await Promise.all([atualizar(), recarregar()]);
  }

  const hoje = new Date();
  const primeiroNome = perfil?.nome.split(' ')[0] ?? '';

  return (
    <TelaAba refreshControl={<RefreshControl refreshing={atualizando} onRefresh={atualizarTudo} />}>
      <View style={styles.topo}>
        <View style={{ flex: 1 }}>
          <ThemedText type="sobrelinha" themeColor="textSecondary">
            {DIAS[hoje.getDay()]}, {hoje.getDate()} de {MESES_LONGOS[hoje.getMonth()]}
          </ThemedText>
          <ThemedText type="subtitle" accessibilityRole="header">
            Olá, {primeiroNome}
          </ThemedText>
        </View>
        <Avatar nome={perfil?.nome ?? ''} tamanho={46} />
      </View>

      <MensagemErro>{erro ?? erroRoteiro}</MensagemErro>

      {viagens && !principal && (
        <Cartao style={styles.vazio}>
          <ThemedText type="secao">
            Nenhuma viagem programada
          </ThemedText>
          <ThemedText themeColor="textSecondary">
            Cadastre a próxima viagem para ver a contagem regressiva e receber os lembretes.
          </ThemedText>
          <Botao titulo="Criar primeira viagem" onPress={() => router.push('/nova-viagem')} />
        </Cartao>
      )}

      {principal && <CartaoViagem viagem={principal} variante="destaque" />}

      {emViagem && podeEditar && (
        <Botao
          titulo="+ Gasto"
          onPress={() => router.push({ pathname: '/gasto', params: { viagem: principal.id } })}
        />
      )}

      {principal && roteiro && (
        <ProximosCompromissos
          trechos={roteiro.trechos}
          hospedagens={roteiro.hospedagens}
          emViagem={emViagem}
          aoTocar={() => router.push({ pathname: '/viagem/[id]', params: { id: principal.id } })}
        />
      )}

      {depois.length > 0 && (
        <View style={styles.secao}>
          {depois.map((v) => (
            <CartaoViagem key={v.id} viagem={v} prefixo="Depois" />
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
  topo: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  vazio: { padding: Spacing.four, gap: Spacing.three },
  secao: { gap: Spacing.two },
});
