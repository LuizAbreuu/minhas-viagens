/** Perfil do amigo: nome e as dicas dele (na fase 3, viagens com gastos compartilhados). */
import { Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { RefreshControl, StyleSheet } from 'react-native';

import { ListaDicas } from '@/components/lista-dicas';
import { ThemedText } from '@/components/themed-text';
import { Carregando, MensagemErro, Tela } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { listarDicasDoAutor, type Dica } from '@/lib/dicas';
import { mensagemDeErro, supabase } from '@/lib/supabase';

export default function PerfilAmigo() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [nome, setNome] = useState<string | null>(null);
  const [dicas, setDicas] = useState<Dica[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [atualizando, setAtualizando] = useState(false);

  const carregar = useCallback(async () => {
    try {
      const [u, d] = await Promise.all([
        supabase.from('usuarios').select('nome').eq('id', id).maybeSingle<{ nome: string }>(),
        listarDicasDoAutor(id),
      ]);
      if (u.error) throw u.error;
      if (!u.data) return setErro('Amigo não encontrado.');
      setNome(u.data.nome);
      setDicas(d);
      setErro(null);
    } catch (e) {
      setErro(mensagemDeErro(e));
    }
  }, [id]);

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

  return (
    <>
      <Stack.Screen options={{ title: nome ?? '' }} />
      {!dicas && !erro ? (
        <Carregando />
      ) : (
        <Tela refreshControl={<RefreshControl refreshing={atualizando} onRefresh={atualizar} />}>
          <MensagemErro>{erro}</MensagemErro>
          {dicas && (
            <ThemedText type="subtitle">
              {dicas.length === 0 ? 'Nenhuma dica ainda' : `${dicas.length} ${dicas.length === 1 ? 'dica' : 'dicas'}`}
            </ThemedText>
          )}
          {dicas && dicas.length === 0 && (
            <ThemedText themeColor="textSecondary" style={styles.vazio}>
              Quando {nome} deixar dicas de alguma cidade, elas aparecem aqui.
            </ThemedText>
          )}
          {dicas && <ListaDicas dicas={dicas} />}
        </Tela>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  vazio: { paddingVertical: Spacing.two },
});
