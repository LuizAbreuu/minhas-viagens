/**
 * Detalhe da viagem: cabeçalho, roteiro (trechos e hospedagens), gastos,
 * dicas dos amigos e Sobre (participantes, editar, arquivar, excluir).
 * Depois da volta, convida a deixar dicas da cidade.
 */
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Capa } from '@/components/capa';
import { DicasViagem } from '@/components/dicas-viagem';
import { GastosViagem } from '@/components/gastos-viagem';
import { LinhaDoTempo } from '@/components/linha-do-tempo';
import { SobreViagem } from '@/components/sobre-viagem';
import { ThemedText } from '@/components/themed-text';
import { Botao, Carregando, Cartao, MensagemErro, Pilula, Segmentos, Tela } from '@/components/ui';
import { Marinho, Spacing } from '@/constants/theme';
import { useSessao } from '@/ctx/sessao';
import { rotuloCidade } from '@/lib/cidades';
import { capitalizar, contagem, intervalo, rotuloNoites, situacao } from '@/lib/datas';
import { listarDicasDaViagem, tenhoDicasNaCidade, type DicaDaViagem } from '@/lib/dicas';
import { listarGastos, type Gasto } from '@/lib/gastos';
import { listarRoteiro, type Hospedagem, type Trecho } from '@/lib/roteiro';
import { mensagemDeErro } from '@/lib/supabase';
import { buscarViagem, type Viagem } from '@/lib/viagens';

type Aba = 'roteiro' | 'gastos' | 'dicas' | 'sobre';

export default function DetalheViagem() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { sessao } = useSessao();
  const [viagem, setViagem] = useState<Viagem | null | undefined>(undefined);
  const [roteiro, setRoteiro] = useState<{ trechos: Trecho[]; hospedagens: Hospedagem[] } | null>(null);
  const [gastos, setGastos] = useState<Gasto[] | null>(null);
  const [dicas, setDicas] = useState<DicaDaViagem[] | null>(null);
  const [convidarDica, setConvidarDica] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [aba, setAba] = useState<Aba>('roteiro');
  const meuId = sessao?.user.id;

  // Recarrega ao voltar dos formulários de trecho, hospedagem e gasto
  const carregarDicas = useCallback(async () => {
    setDicas(await listarDicasDaViagem(id));
  }, [id]);

  const carregar = useCallback(() => {
    Promise.all([buscarViagem(id), listarRoteiro(id), listarGastos(id), listarDicasDaViagem(id)])
      .then(async ([v, r, g, d]) => {
        setViagem(v);
        setRoteiro(r);
        setGastos(g);
        setDicas(d);
        // Convite do fim da viagem: só se ainda não deixei dicas desta cidade
        if (v && meuId && situacao(v.data_ida, v.data_volta) === 'passada') {
          setConvidarDica(!(await tenhoDicasNaCidade(meuId, v.cidade.id)));
        } else setConvidarDica(false);
      })
      .catch((e) => setErro(mensagemDeErro(e)));
  }, [id, meuId]);

  useFocusEffect(carregar);

  if (viagem === undefined && !erro) return <Carregando />;

  if (!viagem) {
    return (
      <Tela>
        <MensagemErro>{erro ?? 'Viagem não encontrada ou você não participa dela.'}</MensagemErro>
      </Tela>
    );
  }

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
      <Stack.Screen options={{ title: 'Detalhe da viagem' }} />
      <Tela>
        <Capa
          altura={168}
          topo={
            <Pilula tom="pessego">{capitalizar(contagem(viagem.data_ida, viagem.data_volta))}</Pilula>
          }>
          <ThemedText type="subtitle" style={styles.nome} accessibilityRole="header">
            {viagem.nome}
          </ThemedText>
          <ThemedText style={styles.dados}>
            {rotuloCidade(viagem.cidade)} · {intervalo(viagem.data_ida, viagem.data_volta)} ·{' '}
            {rotuloNoites(viagem.data_ida, viagem.data_volta)}
          </ThemedText>
          {viagem.arquivada && (
            <ThemedText type="small" style={{ color: Marinho.textoSuave }}>
              Arquivada · desarquive na aba Sobre
            </ThemedText>
          )}
        </Capa>

        <Segmentos
          opcoes={[
            { valor: 'roteiro', rotulo: 'Roteiro' },
            { valor: 'gastos', rotulo: 'Gastos' },
            { valor: 'dicas', rotulo: dicas?.length ? `Dicas (${dicas.length})` : 'Dicas' },
            { valor: 'sobre', rotulo: 'Sobre' },
          ]}
          valor={aba}
          aoMudar={setAba}
        />

        {convidarDica && (
          <Cartao style={styles.emBreve}>
            <ThemedText type="smallBold">Como foi {viagem.cidade.nome}?</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              Deixe dicas para seus amigos: onde comer, o que vale o passeio e o que evitar.
            </ThemedText>
            <Botao
              titulo="Deixar uma dica"
              variante="secundario"
              onPress={() => router.push({ pathname: '/dica', params: { cidade: viagem.cidade.id } })}
            />
          </Cartao>
        )}

        {aba === 'dicas' && !dicas && <MensagemErro>{erro}</MensagemErro>}

        {aba === 'dicas' && dicas && meuId && (
          <DicasViagem
            viagemId={viagem.id}
            cidadeNome={viagem.cidade.nome}
            meuId={meuId}
            dicas={dicas}
            aoMudar={carregarDicas}
            aoAdicionarAmigos={() => router.push('/adicionar-amigo')}
          />
        )}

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

        {aba === 'sobre' && meuId && <SobreViagem viagem={viagem} meuId={meuId} aoMudar={carregar} />}
      </Tela>
    </>
  );
}

const styles = StyleSheet.create({
  nome: { color: Marinho.texto, fontSize: 36, lineHeight: 40 },
  dados: { color: Marinho.texto, fontSize: 13, lineHeight: 18 },
  emBreve: { padding: Spacing.four, gap: Spacing.one },
  adicionar: { flexDirection: 'row', gap: Spacing.two },
});
