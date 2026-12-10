import { useRouter } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';

import { CartaoViagem } from '@/components/cartao-viagem';
import { ThemedText } from '@/components/themed-text';
import { Botao, MensagemErro, Segmentos, TelaAba } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useViagens } from '@/hooks/use-viagens';
import { situacao, type SituacaoViagem } from '@/lib/datas';

const VAZIO: Record<SituacaoViagem, string> = {
  proxima: 'Nenhuma viagem programada.',
  em_andamento: 'Nenhuma viagem acontecendo agora.',
  passada: 'As viagens aparecem aqui depois da data de volta.',
};

export default function Viagens() {
  const router = useRouter();
  const { viagens, erro, atualizando, atualizar } = useViagens();
  const [grupo, setGrupo] = useState<SituacaoViagem>('proxima');
  const [verArquivadas, setVerArquivadas] = useState(false);

  const lista = viagens ?? [];
  const visiveis = lista.filter((v) => !v.arquivada);
  const arquivadas = lista.filter((v) => v.arquivada);
  const temAndamento = visiveis.some((v) => situacao(v.data_ida, v.data_volta) === 'em_andamento');

  const doGrupo = visiveis.filter((v) => situacao(v.data_ida, v.data_volta) === grupo);
  // Passadas: mais recente primeiro
  if (grupo === 'passada') doGrupo.reverse();

  const opcoes: { valor: SituacaoViagem; rotulo: string }[] = [
    { valor: 'proxima', rotulo: 'Próximas' },
    ...(temAndamento ? [{ valor: 'em_andamento' as const, rotulo: 'Em andamento' }] : []),
    { valor: 'passada', rotulo: 'Passadas' },
  ];

  return (
    <TelaAba refreshControl={<RefreshControl refreshing={atualizando} onRefresh={atualizar} />}>
      <ThemedText type="subtitle">Viagens</ThemedText>
      <Segmentos
        opcoes={opcoes}
        valor={opcoes.some((o) => o.valor === grupo) ? grupo : 'proxima'}
        aoMudar={setGrupo}
      />
      <MensagemErro>{erro}</MensagemErro>

      <View style={styles.lista}>
        {viagens && doGrupo.length === 0 && (
          <ThemedText themeColor="textSecondary" style={styles.vazio}>
            {VAZIO[grupo]}
          </ThemedText>
        )}
        {doGrupo.map((v) => (
          <CartaoViagem key={v.id} viagem={v} />
        ))}
      </View>

      <Botao titulo="+ Nova viagem" onPress={() => router.push('/nova-viagem')} />
      <Botao titulo="Entrar com código" variante="texto" onPress={() => router.push('/entrar-com-codigo')} />

      {arquivadas.length > 0 && (
        <>
          <Botao
            titulo={verArquivadas ? 'Esconder arquivadas' : `Ver arquivadas (${arquivadas.length})`}
            variante="texto"
            onPress={() => setVerArquivadas((x) => !x)}
          />
          {verArquivadas && arquivadas.map((v) => <CartaoViagem key={v.id} viagem={v} />)}
        </>
      )}
    </TelaAba>
  );
}

const styles = StyleSheet.create({
  lista: { gap: Spacing.two },
  vazio: { textAlign: 'center', paddingVertical: Spacing.four },
});
