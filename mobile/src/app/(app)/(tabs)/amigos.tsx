/**
 * Aba Amigos (fase 2): minhas dicas, pedidos recebidos, amigos (tocar abre as
 * dicas do amigo) e pedidos enviados.
 */
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, RefreshControl, StyleSheet, View } from 'react-native';

import { CodigoAmigo } from '@/components/codigo-amigo';
import { ThemedText } from '@/components/themed-text';
import { Botao, Cartao, MensagemErro, Rotulo, TelaAba } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { desfazerAmizade, listarAmizades, responderAmizade, type Amizade } from '@/lib/amigos';
import { mensagemDeErro } from '@/lib/supabase';

export default function Amigos() {
  const router = useRouter();
  const [lista, setLista] = useState<Amizade[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [atualizando, setAtualizando] = useState(false);
  const [ocupado, setOcupado] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    try {
      setLista(await listarAmizades());
      setErro(null);
    } catch (e) {
      setErro(mensagemDeErro(e));
    }
  }, []);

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

  async function executar(id: string, acao: () => Promise<void>) {
    setOcupado(id);
    try {
      await acao();
      await carregar();
    } catch (e) {
      setErro(mensagemDeErro(e));
    } finally {
      setOcupado(null);
    }
  }

  function confirmarDesfazer(a: Amizade) {
    const amigo = a.situacao === 'amigo';
    Alert.alert(
      amigo ? `Desfazer amizade com ${a.nome}?` : `Cancelar o pedido para ${a.nome}?`,
      amigo ? 'Vocês deixam de ver as dicas um do outro.' : undefined,
      [
        { text: 'Voltar', style: 'cancel' },
        {
          text: amigo ? 'Desfazer' : 'Cancelar pedido',
          style: 'destructive',
          onPress: () => executar(a.id, () => desfazerAmizade(a.id)),
        },
      ]
    );
  }

  const recebidos = (lista ?? []).filter((a) => a.situacao === 'recebido');
  const amigos = (lista ?? []).filter((a) => a.situacao === 'amigo');
  const enviados = (lista ?? []).filter((a) => a.situacao === 'enviado');

  return (
    <TelaAba refreshControl={<RefreshControl refreshing={atualizando} onRefresh={atualizar} />}>
      <ThemedText type="subtitle">Amigos</ThemedText>
      <MensagemErro>{erro}</MensagemErro>

      <Botao titulo="Minhas dicas" variante="secundario" onPress={() => router.push('/minhas-dicas')} />

      {recebidos.length > 0 && (
        <View style={styles.secao}>
          <Rotulo>{`Pedidos de amizade (${recebidos.length})`}</Rotulo>
          {recebidos.map((a) => (
            <Cartao key={a.id} style={styles.pedido}>
              <ThemedText type="smallBold" style={styles.nome}>
                {a.nome}
              </ThemedText>
              <View style={styles.acoes}>
                <Botao
                  titulo="Recusar"
                  variante="texto"
                  disabled={ocupado === a.id}
                  onPress={() => executar(a.id, () => responderAmizade(a.id, false))}
                />
                <Botao
                  titulo="Aceitar"
                  carregando={ocupado === a.id}
                  onPress={() => executar(a.id, () => responderAmizade(a.id, true))}
                />
              </View>
            </Cartao>
          ))}
        </View>
      )}

      <View style={styles.secao}>
        <Rotulo>{amigos.length > 0 ? `Seus amigos (${amigos.length})` : 'Seus amigos'}</Rotulo>
        {lista && amigos.length === 0 && (
          <ThemedText themeColor="textSecondary" style={styles.vazio}>
            Adicione amigos para trocar dicas dos lugares onde vocês já foram.
          </ThemedText>
        )}
        {amigos.map((a) => (
          <Cartao key={a.id} style={styles.pedido}>
            <Pressable
              style={styles.nome}
              accessibilityRole="button"
              accessibilityHint="Abre as dicas deste amigo"
              onPress={() => router.push({ pathname: '/amigo/[id]', params: { id: a.usuario_id } })}>
              <ThemedText>{a.nome}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                Ver dicas ›
              </ThemedText>
            </Pressable>
            <Botao
              titulo="⋯"
              variante="texto"
              carregando={ocupado === a.id}
              onPress={() => confirmarDesfazer(a)}
              accessibilityLabel={`Opções de ${a.nome}`}
            />
          </Cartao>
        ))}
      </View>

      <Botao titulo="+ Adicionar amigo" onPress={() => router.push('/adicionar-amigo')} />

      {enviados.length > 0 && (
        <View style={styles.secao}>
          <Rotulo>Pedidos enviados</Rotulo>
          {enviados.map((a) => (
            <Cartao key={a.id} style={styles.pedido}>
              <View style={styles.nome}>
                <ThemedText>{a.nome}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  Aguardando resposta
                </ThemedText>
              </View>
              <Botao
                titulo="Cancelar"
                variante="texto"
                carregando={ocupado === a.id}
                onPress={() => confirmarDesfazer(a)}
              />
            </Cartao>
          ))}
        </View>
      )}

      <CodigoAmigo />
    </TelaAba>
  );
}

const styles = StyleSheet.create({
  secao: { gap: Spacing.two },
  pedido: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  nome: { flex: 1 },
  acoes: { flexDirection: 'row', gap: Spacing.one },
  vazio: { paddingVertical: Spacing.two },
});
