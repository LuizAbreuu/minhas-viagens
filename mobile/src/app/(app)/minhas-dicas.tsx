/** Minhas dicas, agrupadas por cidade. Tocar abre para editar. */
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { RefreshControl, StyleSheet } from 'react-native';

import { ListaDicas } from '@/components/lista-dicas';
import { ThemedText } from '@/components/themed-text';
import { Botao, Carregando, MensagemErro, Tela } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useSessao } from '@/ctx/sessao';
import { listarDicasDoAutor, type Dica } from '@/lib/dicas';
import { mensagemDeErro } from '@/lib/supabase';

export default function MinhasDicas() {
  const router = useRouter();
  const { sessao } = useSessao();
  const meuId = sessao?.user.id;
  const [dicas, setDicas] = useState<Dica[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [atualizando, setAtualizando] = useState(false);

  const carregar = useCallback(async () => {
    if (!meuId) return;
    try {
      setDicas(await listarDicasDoAutor(meuId));
      setErro(null);
    } catch (e) {
      setErro(mensagemDeErro(e));
    }
  }, [meuId]);

  useFocusEffect(
    useCallback(() => {
      carregar();
    }, [carregar])
  );

  async function atualizar() {
    setAtualizando(true);
    await carregar();
    setAtualizando(false);
  }

  if (!dicas && !erro) return <Carregando />;

  return (
    <Tela refreshControl={<RefreshControl refreshing={atualizando} onRefresh={atualizar} />}>
      <MensagemErro>{erro}</MensagemErro>
      <Botao titulo="+ Nova dica" onPress={() => router.push('/dica')} />
      {dicas && dicas.length === 0 && (
        <ThemedText themeColor="textSecondary" style={styles.vazio}>
          Deixe dicas das cidades onde você já esteve. Seus amigos vão vê-las quando forem para lá.
        </ThemedText>
      )}
      {dicas && (
        <ListaDicas dicas={dicas} aoTocar={(d) => router.push({ pathname: '/dica', params: { id: d.id } })} />
      )}
    </Tela>
  );
}

const styles = StyleSheet.create({
  vazio: { textAlign: 'center', paddingVertical: Spacing.four },
});
