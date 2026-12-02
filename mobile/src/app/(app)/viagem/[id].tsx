/**
 * Detalhe da viagem: cabeçalho, roteiro (trechos e hospedagens), gastos e
 * participantes. O restante de Sobre chega numa próxima entrega.
 */
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { GastosViagem } from '@/components/gastos-viagem';
import { LinhaDoTempo } from '@/components/linha-do-tempo';
import { ThemedText } from '@/components/themed-text';
import { Botao, Carregando, Cartao, MensagemErro, Rotulo, Segmentos, Tela } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useSessao } from '@/ctx/sessao';
import { useTheme } from '@/hooks/use-theme';
import { rotuloCidade } from '@/lib/cidades';
import { contagem, intervalo, noites } from '@/lib/datas';
import { listarGastos, type Gasto } from '@/lib/gastos';
import { listarRoteiro, type Hospedagem, type Trecho } from '@/lib/roteiro';
import { mensagemDeErro } from '@/lib/supabase';
import { buscarViagem, type Viagem } from '@/lib/viagens';

type Aba = 'roteiro' | 'gastos' | 'sobre';

const PAPEL: Record<string, string> = { dono: 'Dono', editor: 'Pode editar', leitor: 'Só visualiza' };

export default function DetalheViagem() {
  const t = useTheme();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { sessao } = useSessao();
  const [viagem, setViagem] = useState<Viagem | null | undefined>(undefined);
  const [roteiro, setRoteiro] = useState<{ trechos: Trecho[]; hospedagens: Hospedagem[] } | null>(null);
  const [gastos, setGastos] = useState<Gasto[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [aba, setAba] = useState<Aba>('roteiro');

  // Recarrega ao voltar dos formulários de trecho, hospedagem e gasto
  useFocusEffect(
    useCallback(() => {
      Promise.all([buscarViagem(id), listarRoteiro(id), listarGastos(id)])
        .then(([v, r, g]) => {
          setViagem(v);
          setRoteiro(r);
          setGastos(g);
        })
        .catch((e) => setErro(mensagemDeErro(e)));
    }, [id])
  );

  if (viagem === undefined && !erro) return <Carregando />;

  if (!viagem) {
    return (
      <Tela>
        <MensagemErro>{erro ?? 'Viagem não encontrada ou você não participa dela.'}</MensagemErro>
      </Tela>
    );
  }

  const n = noites(viagem.data_ida, viagem.data_volta);
  const meuPapel = viagem.participantes.find((p) => p.usuario_id === sessao?.user.id)?.papel;
  const podeEditar = meuPapel === 'dono' || meuPapel === 'editor';
  const roteiroVazio = !!roteiro && roteiro.trechos.length === 0 && roteiro.hospedagens.length === 0;
  const novoTrecho = () => router.push({ pathname: '/trecho', params: { viagem: viagem.id } });
  const novaHospedagem = () => router.push({ pathname: '/hospedagem', params: { viagem: viagem.id } });
  const novoGasto = () => router.push({ pathname: '/gasto', params: { viagem: viagem.id } });
  // Gasto do roteiro abre o trecho/hospedagem de origem (só é editado lá)
  const abrirGasto = (g: Gasto) => {
    if (g.trecho_id) router.push({ pathname: '/trecho', params: { viagem: viagem.id, id: g.trecho_id } });
    else if (g.hospedagem_id) {
      router.push({ pathname: '/hospedagem', params: { viagem: viagem.id, id: g.hospedagem_id } });
    } else router.push({ pathname: '/gasto', params: { viagem: viagem.id, id: g.id } });
  };

  return (
    <>
      <Stack.Screen options={{ title: viagem.cidade.nome }} />
      <Tela>
        <View style={styles.cabecalho}>
          <ThemedText type="subtitle">{viagem.nome}</ThemedText>
          <ThemedText themeColor="textSecondary">
            {rotuloCidade(viagem.cidade)} · {intervalo(viagem.data_ida, viagem.data_volta)}
            {n > 0 ? ` · ${n} ${n === 1 ? 'noite' : 'noites'}` : ''}
          </ThemedText>
          <ThemedText type="smallBold" style={{ color: t.accent, fontSize: 18 }}>
            {contagem(viagem.data_ida, viagem.data_volta)}
          </ThemedText>
        </View>

        <Segmentos
          opcoes={[
            { valor: 'roteiro', rotulo: 'Roteiro' },
            { valor: 'gastos', rotulo: 'Gastos' },
            { valor: 'sobre', rotulo: 'Sobre' },
          ]}
          valor={aba}
          aoMudar={setAba}
        />

        {aba === 'roteiro' && !roteiro && <MensagemErro>{erro}</MensagemErro>}

        {aba === 'roteiro' && roteiroVazio && (
          <Cartao style={styles.emBreve}>
            <ThemedText type="smallBold">Roteiro vazio</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {podeEditar
                ? 'Adicione o voo ou ônibus e a hospedagem. O que você pagou já entra nos gastos.'
                : 'Ainda não há trechos nem hospedagens nesta viagem.'}
            </ThemedText>
          </Cartao>
        )}

        {aba === 'roteiro' && roteiro && !roteiroVazio && (
          <LinhaDoTempo
            trechos={roteiro.trechos}
            hospedagens={roteiro.hospedagens}
            aoTocarTrecho={
              podeEditar
                ? (tr) => router.push({ pathname: '/trecho', params: { viagem: viagem.id, id: tr.id } })
                : undefined
            }
            aoTocarHospedagem={
              podeEditar
                ? (h) => router.push({ pathname: '/hospedagem', params: { viagem: viagem.id, id: h.id } })
                : undefined
            }
          />
        )}

        {aba === 'roteiro' && podeEditar && (
          <View style={styles.adicionar}>
            <Botao titulo="+ Transporte" variante="secundario" style={{ flex: 1 }} onPress={novoTrecho} />
            <Botao titulo="+ Hospedagem" variante="secundario" style={{ flex: 1 }} onPress={novaHospedagem} />
          </View>
        )}

        {aba === 'gastos' && !gastos && <MensagemErro>{erro}</MensagemErro>}

        {aba === 'gastos' && gastos?.length === 0 && (
          <Cartao style={styles.emBreve}>
            <ThemedText type="smallBold">Nenhum gasto ainda</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              Passagens e hospedagens com valor entram aqui sozinhas. Os outros gastos você registra em + Gasto.
            </ThemedText>
          </Cartao>
        )}

        {aba === 'gastos' && gastos && gastos.length > 0 && (
          <GastosViagem
            viagem={viagem}
            gastos={gastos}
            meuId={sessao?.user.id}
            aoTocar={podeEditar ? abrirGasto : undefined}
          />
        )}

        {aba === 'gastos' && podeEditar && <Botao titulo="+ Gasto" onPress={novoGasto} />}

        {aba === 'sobre' && (
          <View style={styles.sobre}>
            <Rotulo>Participantes</Rotulo>
            <Cartao>
              {viagem.participantes.map((p) => (
                <View key={p.usuario_id} style={styles.participante}>
                  <ThemedText>
                    {p.usuario_id === sessao?.user.id ? 'Você' : (p.usuario?.nome?.trim() || 'Participante')}
                  </ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    {PAPEL[p.papel]}
                  </ThemedText>
                </View>
              ))}
            </Cartao>
            {meuPapel === 'dono' && (
              <ThemedText type="small" themeColor="textSecondary">
                Convidar participantes, editar, arquivar e excluir chegam nas próximas entregas.
              </ThemedText>
            )}
          </View>
        )}
      </Tela>
    </>
  );
}

const styles = StyleSheet.create({
  cabecalho: { gap: Spacing.one },
  emBreve: { padding: Spacing.four, gap: Spacing.one },
  sobre: { gap: Spacing.two },
  adicionar: { flexDirection: 'row', gap: Spacing.two },
  participante: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: Spacing.one },
});
