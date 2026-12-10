/**
 * Convidar por link ou código (aba Sobre). Só o dono. Cada convite vale para
 * uma pessoa e expira em 14 dias; os pendentes aparecem aqui para
 * compartilhar de novo ou cancelar. Parâmetro: viagem.
 */
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Share, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Botao, Carregando, Cartao, MensagemErro, Rotulo, Segmentos, Tela } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useSessao } from '@/ctx/sessao';
import {
  cancelarConvite,
  criarConvite,
  formatarCodigoConvite,
  listarConvitesPendentes,
  mensagemDoConvite,
  type Convite,
} from '@/lib/convites';
import { mensagemDeErro } from '@/lib/supabase';
import { buscarViagem, type Viagem } from '@/lib/viagens';

const PAPEL = { editor: 'Pode editar', leitor: 'Só visualiza' } as const;

export default function TelaConvidarLink() {
  const router = useRouter();
  const { viagem: viagemId } = useLocalSearchParams<{ viagem: string }>();
  const { sessao } = useSessao();
  const [viagem, setViagem] = useState<Viagem | null>(null);
  const [pendentes, setPendentes] = useState<Convite[] | null>(null);
  const [papel, setPapel] = useState<Convite['papel']>('editor');
  const [gerando, setGerando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(
    () =>
      Promise.all([buscarViagem(viagemId), listarConvitesPendentes(viagemId)]).then(([v, c]) => {
        setViagem(v);
        setPendentes(c);
      }),
    [viagemId]
  );

  useEffect(() => {
    Promise.all([buscarViagem(viagemId), listarConvitesPendentes(viagemId)])
      .then(([v, c]) => {
        setViagem(v);
        setPendentes(c);
      })
      .catch((e) => setErro(mensagemDeErro(e)));
  }, [viagemId]);

  async function compartilhar(c: Convite) {
    if (!viagem) return;
    await Share.share({ message: mensagemDoConvite(c, viagem.nome) });
  }

  async function gerar() {
    if (!sessao) return;
    setErro(null);
    setGerando(true);
    try {
      const c = await criarConvite(viagemId, papel, sessao.user.id);
      await carregar();
      await compartilhar(c);
    } catch (e) {
      setErro(mensagemDeErro(e));
    } finally {
      setGerando(false);
    }
  }

  function cancelar(c: Convite) {
    Alert.alert('Cancelar convite?', `O código ${formatarCodigoConvite(c.codigo)} deixa de funcionar.`, [
      { text: 'Voltar', style: 'cancel' },
      {
        text: 'Cancelar convite',
        style: 'destructive',
        onPress: async () => {
          try {
            await cancelarConvite(c.id);
            await carregar();
          } catch (e) {
            setErro(mensagemDeErro(e));
          }
        },
      },
    ]);
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: 'Convidar por link',
          headerLeft: () => <Botao titulo="Fechar" variante="texto" onPress={() => router.back()} />,
        }}
      />
      {!pendentes && !erro ? (
        <Carregando />
      ) : (
        <Tela>
          <ThemedText themeColor="textSecondary">
            Para quem ainda não é seu amigo no app ou nem tem conta. Cada convite vale para uma pessoa,
            por 14 dias.
          </ThemedText>

          <Rotulo>Papel na viagem</Rotulo>
          <Segmentos
            opcoes={[
              { valor: 'editor', rotulo: PAPEL.editor },
              { valor: 'leitor', rotulo: PAPEL.leitor },
            ]}
            valor={papel}
            aoMudar={setPapel}
          />

          <MensagemErro>{erro}</MensagemErro>
          <Botao titulo="Gerar convite e compartilhar" onPress={gerar} carregando={gerando} disabled={!viagem} />

          {pendentes && pendentes.length > 0 && (
            <>
              <Rotulo>Convites pendentes</Rotulo>
              {pendentes.map((c) => (
                <Cartao key={c.id} style={styles.convite}>
                  <ThemedText type="smallBold" style={styles.codigo} selectable>
                    {formatarCodigoConvite(c.codigo)}
                  </ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    {PAPEL[c.papel]} · vale até{' '}
                    {new Date(c.expira_em).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' })}
                  </ThemedText>
                  <View style={styles.acoes}>
                    <Botao
                      titulo="Compartilhar"
                      variante="secundario"
                      style={{ flex: 1 }}
                      onPress={() => compartilhar(c)}
                    />
                    <Botao titulo="Cancelar" variante="texto" onPress={() => cancelar(c)} />
                  </View>
                </Cartao>
              ))}
            </>
          )}
        </Tela>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  convite: { gap: Spacing.one },
  codigo: { fontSize: 20, letterSpacing: 1 },
  acoes: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, marginTop: Spacing.one },
});
