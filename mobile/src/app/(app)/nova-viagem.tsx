/**
 * Nova viagem em 3 passos: destino → datas → nome (fluxo A do docs/telas-e-fluxos).
 */
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { BuscaCidade } from '@/components/busca-cidade';
import { CalendarioIntervalo } from '@/components/calendario-intervalo';
import { Capa } from '@/components/capa';
import { IconeCaixa } from '@/components/icone';
import { ThemedText } from '@/components/themed-text';
import { Botao, Cabecalho, Campo, Cartao, Linha, MensagemErro, Rotulo, Tela } from '@/components/ui';
import { Marinho, Radius, Spacing } from '@/constants/theme';
import { useSessao } from '@/ctx/sessao';
import { useTheme } from '@/hooks/use-theme';
import { salvarCidade, type CidadeSugestao } from '@/lib/cidades';
import { capitalizar, intervalo, mesAno, rotuloNoites, type DataISO } from '@/lib/datas';
import { deveExplicarLembretes } from '@/lib/notificacoes';
import { mensagemDeErro } from '@/lib/supabase';
import { criarViagem } from '@/lib/viagens';

type Passo = 1 | 2 | 3;

export default function NovaViagem() {
  const t = useTheme();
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
          title: 'Nova viagem',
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
          <Passos passo={2} rotulo="Datas" />
          <Cabecalho titulo="Quando você vai?" apoio="Toque na data de ida e depois na de volta." />
          <CalendarioIntervalo
            ida={ida}
            volta={volta}
            aoMudar={(i, v) => {
              setIda(i);
              setVolta(v);
            }}
          />
          <View style={styles.datas}>
            <DataEscolhida rotulo="Ida" data={ida} />
            <DataEscolhida rotulo="Volta" data={volta} />
          </View>
          <ThemedText type="smallBold" style={styles.resumo}>
            {ida && volta
              ? `${capitalizar(rotuloNoites(ida, volta))} em ${cidade?.nome}`
              : ida
                ? 'Agora escolha a volta'
                : ' '}
          </ThemedText>
          <View style={styles.espaco} />
          <Botao titulo="Continuar" disabled={!ida || !volta} onPress={() => setPasso(3)} />
          {ida && !volta && (
            <Botao titulo="Volta no mesmo dia" variante="texto" onPress={() => setVolta(ida)} />
          )}
        </Tela>
      )}

      {passo === 3 && cidade && ida && volta && (
        <Tela>
          <Passos passo={3} rotulo="Nome" />
          <Cabecalho titulo="Nome da viagem" apoio="Use o nome sugerido ou escolha o seu." />
          <Rotulo>Nome</Rotulo>
          <Campo
            value={nome}
            onChangeText={setNomeDigitado}
            autoFocus
            returnKeyType="done"
            onSubmitEditing={criar}
            accessibilityLabel="Nome da viagem"
          />
          <Capa altura={200}>
            <ThemedText type="sobrelinha" style={{ color: Marinho.texto }}>
              {cidade.pais}
            </ThemedText>
            <ThemedText type="subtitle" style={{ color: Marinho.texto }}>
              {cidade.nome}
            </ThemedText>
            <ThemedText style={styles.dados}>
              {intervalo(ida, volta)} · {rotuloNoites(ida, volta)}
            </ThemedText>
          </Capa>
          <Cartao style={[styles.lembretes, { backgroundColor: t.backgroundSelected, borderColor: t.backgroundSelected }]}>
            <Linha
              inicio={<IconeCaixa nome="sino" />}
              titulo="Lembretes de viagem"
              detalhe="30, 7 e 1 dia antes da partida."
            />
          </Cartao>
          <View style={styles.espaco} />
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
      <Passos passo={1} rotulo="Destino" />
      <Cabecalho titulo="Para onde você vai?" apoio="Busque a cidade de destino da sua viagem." />
      <Rotulo>Cidade de destino</Rotulo>
      <BuscaCidade
        aoEscolher={aoEscolher}
        textoInicial={selecionada?.nome}
        autoFocus
        rotuloAcessivel="Cidade de destino"
      />
    </Tela>
  );
}

/** Barra de progresso dos 3 passos. */
function Passos({ passo, rotulo }: { passo: Passo; rotulo: string }) {
  const t = useTheme();
  return (
    <View style={styles.passos}>
      <View style={styles.barras}>
        {[1, 2, 3].map((n) => (
          <View key={n} style={[styles.barra, { backgroundColor: n <= passo ? t.accent : t.backgroundSelected }]} />
        ))}
      </View>
      <View style={styles.barras}>
        <ThemedText type="sobrelinha" style={{ flex: 1 }}>
          {rotulo}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {passo} de 3
        </ThemedText>
      </View>
    </View>
  );
}

function DataEscolhida({ rotulo, data }: { rotulo: string; data: DataISO | null }) {
  const t = useTheme();
  return (
    <View style={[styles.data, { backgroundColor: t.backgroundSelected }]}>
      <ThemedText type="small">{rotulo}</ThemedText>
      <ThemedText type="smallBold">{data ? intervalo(data, data) : '—'}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  resumo: { textAlign: 'center' },
  espaco: { flex: 1 },
  passos: { gap: Spacing.two },
  barras: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two - 2 },
  barra: { flex: 1, height: 4, borderRadius: Radius.pill },
  datas: { flexDirection: 'row', gap: Spacing.two + 2 },
  data: { flex: 1, borderRadius: Radius.md, padding: Spacing.three, gap: Spacing.half },
  dados: { color: Marinho.texto, fontSize: 13, lineHeight: 18 },
  lembretes: { paddingVertical: Spacing.one },
});
