/**
 * Nova viagem em 3 passos: destino → datas → nome (fluxo A do docs/telas-e-fluxos).
 */
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { BuscaCidade } from '@/components/busca-cidade';
import { CalendarioIntervalo } from '@/components/calendario-intervalo';
import { ThemedText } from '@/components/themed-text';
import { Botao, Campo, Cartao, MensagemErro, Tela } from '@/components/ui';
import { useSessao } from '@/ctx/sessao';
import { rotuloCidade, salvarCidade, type CidadeSugestao } from '@/lib/cidades';
import { intervalo, mesAno, noites, type DataISO } from '@/lib/datas';
import { deveExplicarLembretes } from '@/lib/notificacoes';
import { mensagemDeErro } from '@/lib/supabase';
import { criarViagem } from '@/lib/viagens';

type Passo = 1 | 2 | 3;

export default function NovaViagem() {
  const router = useRouter();
  const { sessao } = useSessao();
  const [passo, setPasso] = useState<Passo>(1);
  const [cidade, setCidade] = useState<CidadeSugestao | null>(null);
  const [ida, setIda] = useState<DataISO | null>(null);
  const [volta, setVolta] = useState<DataISO | null>(null);
  // null = usar o nome sugerido ("Florianópolis · jan 2027") até o usuário editar
  const [nomeDigitado, setNomeDigitado] = useState<string | null>(null);
  const [criando, setCriando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const nome = nomeDigitado ?? (cidade && ida ? `${cidade.nome} · ${mesAno(ida)}` : '');

  async function criar() {
    if (!cidade || !ida || !volta || !sessao) return;
    setCriando(true);
    setErro(null);
    try {
      const c = await salvarCidade(cidade);
      const id = await criarViagem({
        donoId: sessao.user.id,
        nome: nome.trim() || cidade.nome,
        cidadeId: c.id,
        dataIda: ida,
        dataVolta: volta,
      });
      if (await deveExplicarLembretes().catch(() => false)) {
        router.replace({ pathname: '/permitir-notificacoes', params: { viagem: id } });
      } else router.replace({ pathname: '/viagem/[id]', params: { id } });
    } catch (e) {
      setErro(mensagemDeErro(e));
      setCriando(false);
    }
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: `Nova viagem · ${passo} de 3`,
          headerLeft: () => (
            <Botao
              titulo={passo === 1 ? 'Cancelar' : 'Voltar'}
              variante="texto"
              onPress={() => (passo === 1 ? router.back() : setPasso((p) => (p - 1) as Passo))}
            />
          ),
        }}
      />
      {passo === 1 && (
        <PassoDestino
          selecionada={cidade}
          aoEscolher={(c) => {
            setCidade(c);
            setPasso(2);
          }}
        />
      )}

      {passo === 2 && (
        <Tela>
          <ThemedText type="subtitle">Quando?</ThemedText>
          <ThemedText themeColor="textSecondary">Toque na data de ida e depois na de volta.</ThemedText>
          <CalendarioIntervalo
            ida={ida}
            volta={volta}
            aoMudar={(i, v) => {
              setIda(i);
              setVolta(v);
            }}
          />
          <ThemedText type="smallBold" style={styles.resumo}>
            {ida && volta
              ? `${intervalo(ida, volta)} · ${noites(ida, volta) === 0 ? 'bate e volta' : `${noites(ida, volta)} ${noites(ida, volta) === 1 ? 'noite' : 'noites'}`}`
              : ida
                ? 'Agora escolha a volta'
                : ' '}
          </ThemedText>
          <Botao titulo="Continuar" disabled={!ida || !volta} onPress={() => setPasso(3)} />
          {ida && !volta && (
            <Botao titulo="Volta no mesmo dia" variante="texto" onPress={() => setVolta(ida)} />
          )}
        </Tela>
      )}

      {passo === 3 && cidade && ida && volta && (
        <Tela>
          <ThemedText type="subtitle">Nome da viagem</ThemedText>
          <Campo
            value={nome}
            onChangeText={setNomeDigitado}
            autoFocus
            returnKeyType="done"
            onSubmitEditing={criar}
            accessibilityLabel="Nome da viagem"
          />
          <Cartao>
            <ThemedText type="smallBold">{rotuloCidade(cidade)}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {intervalo(ida, volta)}
            </ThemedText>
          </Cartao>
          <ThemedText type="small" themeColor="textSecondary">
            Os lembretes de 30, 7 e 1 dia antes já ficam agendados.
          </ThemedText>
          <MensagemErro>{erro}</MensagemErro>
          <Botao titulo="Criar viagem" onPress={criar} carregando={criando} />
        </Tela>
      )}
    </>
  );
}

function PassoDestino({
  selecionada,
  aoEscolher,
}: {
  selecionada: CidadeSugestao | null;
  aoEscolher: (c: CidadeSugestao) => void;
}) {
  return (
    <Tela>
      <ThemedText type="subtitle">Para onde você vai?</ThemedText>
      <BuscaCidade
        aoEscolher={aoEscolher}
        textoInicial={selecionada?.nome}
        autoFocus
        rotuloAcessivel="Cidade de destino"
      />
    </Tela>
  );
}

const styles = StyleSheet.create({
  resumo: { textAlign: 'center', fontSize: 16 },
});
