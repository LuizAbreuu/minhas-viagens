/**
 * Aba Amigos (fase 2): minhas dicas, pedidos recebidos, amigos (tocar abre as
 * dicas do amigo) e pedidos enviados.
 */
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, RefreshControl, StyleSheet, View } from 'react-native';

import { CodigoAmigo } from '@/components/codigo-amigo';
import { Icone } from '@/components/icone';
import { ThemedText } from '@/components/themed-text';
import {
  Avatar,
  Botao,
  Cabecalho,
  Cartao,
  CartaoLista,
  Linha,
  MensagemErro,
  TelaAba,
  TituloSecao,
} from '@/components/ui';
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
      <Cabecalho titulo="Amigos" apoio="Troque dicas com quem você conhece." />
      <MensagemErro>{erro}</MensagemErro>

      <View style={styles.acoes}>
        <Botao titulo="+ Adicionar amigo" style={styles.flex} onPress={() => router.push('/adicionar-amigo')} />
        <Botao
          titulo="Minhas dicas"
          variante="secundario"
          style={styles.flex}
          onPress={() => router.push('/minhas-dicas')}
        />
      </View>

      {recebidos.length > 0 && (
        <View style={styles.secao}>
          <TituloSecao detalhe={`${recebidos.length} ${recebidos.length === 1 ? 'pendente' : 'pendentes'}`}>
            Pedidos de amizade
          </TituloSecao>
          {recebidos.map((a) => (
            <Cartao key={a.id} style={styles.pedido}>
              <Linha inicio={<Avatar nome={a.nome} />} titulo={a.nome} detalhe="Enviou um pedido de amizade" />
              <View style={styles.acoes}>
                <Botao
                  titulo="Recusar"
                  variante="secundario"
                  style={styles.flex}
                  disabled={ocupado === a.id}
                  onPress={() => executar(a.id, () => responderAmizade(a.id, false))}
                />
                <Botao
                  titulo="Aceitar"
                  style={styles.flex}
                  carregando={ocupado === a.id}
                  onPress={() => executar(a.id, () => responderAmizade(a.id, true))}
                />
              </View>
            </Cartao>
          ))}
        </View>
      )}

      <View style={styles.secao}>
        <TituloSecao
          detalhe={amigos.length > 0 ? `${amigos.length} ${amigos.length === 1 ? 'amigo' : 'amigos'}` : undefined}>
          Meus amigos
        </TituloSecao>
        {lista && amigos.length === 0 && (
          <ThemedText themeColor="textSecondary" style={styles.vazio}>
            Adicione amigos para trocar dicas dos lugares onde vocês já foram.
          </ThemedText>
        )}
        {amigos.length > 0 && (
          <CartaoLista>
            {amigos.map((a) => (
              <View key={a.id} style={styles.amigo}>
                <View style={styles.flex}>
                  <Linha
                    inicio={<Avatar nome={a.nome} />}
                    titulo={a.nome}
                    detalhe="Ver dicas de viagem"
                    accessibilityHint="Abre as dicas deste amigo"
                    onPress={() => router.push({ pathname: '/amigo/[id]', params: { id: a.usuario_id } })}
                  />
                </View>
                <Pressable
                  onPress={() => confirmarDesfazer(a)}
                  disabled={ocupado === a.id}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={`Opções de ${a.nome}`}
                  style={({ pressed }) => [styles.opcoes, { opacity: pressed || ocupado === a.id ? 0.5 : 1 }]}>
                  <Icone nome="mais" />
                </Pressable>
              </View>
            ))}
          </CartaoLista>
        )}
      </View>

      {enviados.length > 0 && (
        <View style={styles.secao}>
          <TituloSecao>Pedidos enviados</TituloSecao>
          <CartaoLista>
            {enviados.map((a) => (
              <Linha
                key={a.id}
                inicio={<Avatar nome={a.nome} />}
                titulo={a.nome}
                detalhe="Aguardando resposta"
                fim={
                  <Botao
                    titulo="Cancelar"
                    variante="texto"
                    carregando={ocupado === a.id}
                    onPress={() => confirmarDesfazer(a)}
                  />
                }
              />
            ))}
          </CartaoLista>
        </View>
      )}

      <CodigoAmigo />
    </TelaAba>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  secao: { gap: Spacing.two },
  pedido: { gap: Spacing.two, paddingTop: Spacing.one },
  amigo: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  opcoes: { width: 36, height: 44, alignItems: 'center', justifyContent: 'center' },
  acoes: { flexDirection: 'row', gap: Spacing.two },
  vazio: { paddingVertical: Spacing.two },
});
