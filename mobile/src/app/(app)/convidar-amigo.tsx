/**
 * Convidar um amigo para a viagem (aba Sobre). Só o dono; o amigo entra na
 * hora com o papel escolhido. Quem não é amigo entra pelo link de convite
 * (próxima entrega). Parâmetro: viagem.
 */
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Botao, Carregando, Cartao, MensagemErro, Rotulo, Segmentos, Tela } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { listarAmizades, type Amizade } from '@/lib/amigos';
import { mensagemDeErro } from '@/lib/supabase';
import { adicionarParticipante, buscarViagem, type Papel } from '@/lib/viagens';

export default function TelaConvidarAmigo() {
  const t = useTheme();
  const router = useRouter();
  const { viagem: viagemId } = useLocalSearchParams<{ viagem: string }>();
  const [amigos, setAmigos] = useState<Amizade[] | null>(null);
  const [papel, setPapel] = useState<Exclude<Papel, 'dono'>>('editor');
  const [adicionando, setAdicionando] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([listarAmizades(), buscarViagem(viagemId)])
      .then(([lista, viagem]) => {
        const jaParticipam = new Set(viagem?.participantes.map((p) => p.usuario_id));
        setAmigos(lista.filter((a) => a.situacao === 'amigo' && !jaParticipam.has(a.usuario_id)));
      })
      .catch((e) => setErro(mensagemDeErro(e)));
  }, [viagemId]);

  async function adicionar(a: Amizade) {
    setErro(null);
    setAdicionando(a.usuario_id);
    try {
      await adicionarParticipante(viagemId, a.usuario_id, papel);
      router.back();
    } catch (e) {
      setErro(mensagemDeErro(e));
      setAdicionando(null);
    }
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: 'Convidar amigo',
          headerLeft: () => <Botao titulo="Cancelar" variante="texto" onPress={() => router.back()} />,
        }}
      />
      {!amigos && !erro ? (
        <Carregando />
      ) : (
        <Tela>
          <Rotulo>Papel na viagem</Rotulo>
          <Segmentos
            opcoes={[
              { valor: 'editor', rotulo: 'Pode editar' },
              { valor: 'leitor', rotulo: 'Só visualiza' },
            ]}
            valor={papel}
            aoMudar={setPapel}
          />
          <ThemedText type="small" themeColor="textSecondary">
            {papel === 'editor'
              ? 'Adiciona e muda trechos, hospedagens e gastos. Não arquiva nem exclui a viagem.'
              : 'Vê o roteiro, os gastos e as dicas, sem mudar nada.'}
          </ThemedText>

          <MensagemErro>{erro}</MensagemErro>

          {amigos && amigos.length === 0 && (
            <Cartao style={styles.vazio}>
              <ThemedText type="smallBold">Nenhum amigo para convidar</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                Seus amigos já estão na viagem, ou você ainda não adicionou nenhum.
              </ThemedText>
              <Botao
                titulo="Adicionar amigo"
                variante="secundario"
                onPress={() => router.push('/adicionar-amigo')}
              />
            </Cartao>
          )}

          {amigos && amigos.length > 0 && (
            <>
              <Rotulo>Toque para adicionar</Rotulo>
              <Cartao>
                {amigos.map((a) => (
                  <Pressable
                    key={a.usuario_id}
                    onPress={() => adicionar(a)}
                    disabled={!!adicionando}
                    accessibilityRole="button"
                    accessibilityLabel={`Adicionar ${a.nome}`}
                    style={({ pressed }) => [styles.amigo, pressed && { opacity: 0.6 }]}
                  >
                    <ThemedText style={{ flex: 1 }}>{a.nome}</ThemedText>
                    <ThemedText type="smallBold" style={{ color: t.accent }}>
                      {adicionando === a.usuario_id ? 'Adicionando…' : 'Adicionar'}
                    </ThemedText>
                  </Pressable>
                ))}
              </Cartao>
            </>
          )}
        </Tela>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  vazio: { padding: Spacing.four, gap: Spacing.one },
  amigo: { flexDirection: 'row', alignItems: 'center', paddingVertical: Spacing.two },
});
