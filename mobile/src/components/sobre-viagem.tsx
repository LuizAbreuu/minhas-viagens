/**
 * Aba Sobre da viagem: observações, participantes e ações.
 * - Dono: convida amigo, troca papel, remove, arquiva e exclui.
 * - Dono e editor: editam a viagem.
 * - Quem não é dono: sai da viagem.
 * O banco confere tudo (RLS e gatilho viagem_proteger_campos_do_dono).
 */
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Botao, Cartao, MensagemErro, Rotulo } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { mensagemDeErro } from '@/lib/supabase';
import {
  arquivarViagem,
  excluirViagem,
  mudarPapel,
  removerParticipante,
  type Papel,
  type Viagem,
} from '@/lib/viagens';

const PAPEL: Record<Papel, string> = { dono: 'Dono', editor: 'Pode editar', leitor: 'Só visualiza' };

type Participante = Viagem['participantes'][number];

type Props = {
  viagem: Viagem;
  meuId: string;
  /** Recarrega a viagem depois de uma mudança */
  aoMudar: () => void;
};

export function SobreViagem({ viagem, meuId, aoMudar }: Props) {
  const t = useTheme();
  const router = useRouter();
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const meuPapel = viagem.participantes.find((p) => p.usuario_id === meuId)?.papel;
  const souDono = meuPapel === 'dono';
  const podeEditar = souDono || meuPapel === 'editor';

  // Dono primeiro, depois por nome
  const participantes = [...viagem.participantes].sort((a, b) =>
    a.papel === 'dono' ? -1 : b.papel === 'dono' ? 1 : nomeDe(a, meuId).localeCompare(nomeDe(b, meuId))
  );

  async function executar(acao: () => Promise<void>, depois: () => void = aoMudar) {
    setErro(null);
    setOcupado(true);
    try {
      await acao();
      depois();
    } catch (e) {
      setErro(mensagemDeErro(e));
    } finally {
      setOcupado(false);
    }
  }

  function gerenciar(p: Participante) {
    const nome = nomeDe(p, meuId);
    const outro: Exclude<Papel, 'dono'> = p.papel === 'editor' ? 'leitor' : 'editor';
    // Android mostra no máximo 3 botões no Alert
    Alert.alert(nome, `Hoje: ${PAPEL[p.papel].toLowerCase()}.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: `Mudar para "${PAPEL[outro]}"`,
        onPress: () => executar(() => mudarPapel(viagem.id, p.usuario_id, outro)),
      },
      {
        text: 'Remover',
        style: 'destructive',
        onPress: () =>
          Alert.alert(`Remover ${nome}?`, `${nome} deixa de ver a viagem. Dá para convidar de novo depois.`, [
            { text: 'Cancelar', style: 'cancel' },
            {
              text: 'Remover',
              style: 'destructive',
              onPress: () => executar(() => removerParticipante(viagem.id, p.usuario_id)),
            },
          ]),
      },
    ]);
  }

  function sair() {
    Alert.alert('Sair da viagem?', 'Você deixa de ver o roteiro, os gastos e as dicas. Só volta se for convidado de novo.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Sair',
        style: 'destructive',
        onPress: () => executar(() => removerParticipante(viagem.id, meuId), () => router.back()),
      },
    ]);
  }

  function arquivar() {
    const arquivar = !viagem.arquivada;
    if (!arquivar) return executar(() => arquivarViagem(viagem.id, false));
    Alert.alert(
      'Arquivar viagem?',
      'Ela some das listas e para de mandar lembretes. Fica em "Ver arquivadas", na aba Viagens, e dá para desarquivar.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Arquivar', onPress: () => executar(() => arquivarViagem(viagem.id, true)) },
      ]
    );
  }

  function excluir() {
    Alert.alert(
      'Excluir viagem?',
      'Apaga o roteiro, os gastos e os participantes para todos. Isso não pode ser desfeito.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Excluir',
          style: 'destructive',
          onPress: () => executar(() => excluirViagem(viagem.id), () => router.back()),
        },
      ]
    );
  }

  return (
    <View style={styles.sobre}>
      {viagem.observacoes ? (
        <>
          <Rotulo>Observações</Rotulo>
          <Cartao>
            <ThemedText>{viagem.observacoes}</ThemedText>
          </Cartao>
        </>
      ) : null}

      <Rotulo>Participantes</Rotulo>
      <Cartao>
        {participantes.map((p) => {
          const gerenciavel = souDono && p.papel !== 'dono';
          return (
            <Pressable
              key={p.usuario_id}
              onPress={gerenciavel ? () => gerenciar(p) : undefined}
              disabled={!gerenciavel || ocupado}
              accessibilityRole={gerenciavel ? 'button' : undefined}
              accessibilityHint={gerenciavel ? 'Trocar papel ou remover' : undefined}
              style={({ pressed }) => [styles.participante, pressed && { opacity: 0.6 }]}
            >
              <ThemedText style={{ flex: 1 }}>{nomeDe(p, meuId)}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {PAPEL[p.papel]}
              </ThemedText>
              {gerenciavel && (
                <ThemedText type="smallBold" style={{ color: t.accent }}>
                  {'  ›'}
                </ThemedText>
              )}
            </Pressable>
          );
        })}
      </Cartao>

      {souDono && (
        <View style={styles.convidar}>
          <Botao
            titulo="+ Amigo"
            variante="secundario"
            style={{ flex: 1 }}
            disabled={ocupado}
            onPress={() => router.push({ pathname: '/convidar-amigo', params: { viagem: viagem.id } })}
          />
          <Botao
            titulo="+ Por link"
            variante="secundario"
            style={{ flex: 1 }}
            disabled={ocupado}
            onPress={() => router.push({ pathname: '/convidar-link', params: { viagem: viagem.id } })}
          />
        </View>
      )}

      <MensagemErro>{erro}</MensagemErro>

      {podeEditar && (
        <Botao
          titulo="Editar viagem"
          variante="secundario"
          disabled={ocupado}
          onPress={() => router.push({ pathname: '/editar-viagem', params: { id: viagem.id } })}
        />
      )}

      {souDono ? (
        <>
          <Botao
            titulo={viagem.arquivada ? 'Desarquivar viagem' : 'Arquivar viagem'}
            variante="texto"
            disabled={ocupado}
            onPress={arquivar}
          />
          <Botao titulo="Excluir viagem" variante="texto" disabled={ocupado} onPress={excluir} />
        </>
      ) : (
        <Botao titulo="Sair da viagem" variante="texto" disabled={ocupado} onPress={sair} />
      )}
    </View>
  );
}

function nomeDe(p: Participante, meuId: string): string {
  return p.usuario_id === meuId ? 'Você' : p.usuario?.nome?.trim() || 'Participante';
}

const styles = StyleSheet.create({
  sobre: { gap: Spacing.two },
  convidar: { flexDirection: 'row', gap: Spacing.two },
  participante: { flexDirection: 'row', alignItems: 'center', paddingVertical: Spacing.two },
});
