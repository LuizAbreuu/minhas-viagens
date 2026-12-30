/**
 * Novo gasto / editar gasto (PRD 3.5, fluxo B: "valor + 2 toques").
 * Padrões: hoje · pago por você · cobre todos os participantes.
 * Parâmetros: viagem (obrigatório), id (editar).
 */
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { CampoMoeda, Conversao, resolverCotacao } from '@/components/campo-moeda';
import { CampoData, Secao } from '@/components/campos-roteiro';
import { Icone } from '@/components/icone';
import { ThemedText } from '@/components/themed-text';
import { Botao, Campo, Carregando, Chips, Contador, MensagemErro, Tela } from '@/components/ui';
import { Fonts, Marinho, Radius, Spacing } from '@/constants/theme';
import { useSessao } from '@/ctx/sessao';
import { paraReais } from '@/lib/cambio';
import { hojeISO, somarDias, type DataISO } from '@/lib/datas';
import { cotacaoParaCampo, lerValor, valorParaCampo } from '@/lib/dinheiro';
import { CATEGORIAS, buscarGasto, excluirGasto, salvarGasto, type Categoria, type Gasto } from '@/lib/gastos';
import { mensagemDeErro } from '@/lib/supabase';
import { buscarViagem, nomeParticipante, type Viagem } from '@/lib/viagens';

type Params = { viagem: string; id?: string };

export default function TelaGasto() {
  const router = useRouter();
  const { viagem: viagemId, id } = useLocalSearchParams<Params>();
  const [dados, setDados] = useState<{ viagem: Viagem; gasto: Gasto | null } | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([buscarViagem(viagemId), id ? buscarGasto(id) : Promise.resolve(null)])
      .then(([viagem, gasto]) => {
        if (!viagem || (id && !gasto)) setErro('Gasto não encontrado.');
        else setDados({ viagem, gasto });
      })
      .catch((e) => setErro(mensagemDeErro(e)));
  }, [viagemId, id]);

  return (
    <>
      <Stack.Screen
        options={{
          title: id ? 'Editar gasto' : 'Novo gasto',
          headerLeft: () => <Botao titulo="Cancelar" variante="texto" onPress={() => router.back()} />,
        }}
      />
      {erro ? (
        <Tela>
          <MensagemErro>{erro}</MensagemErro>
        </Tela>
      ) : !dados ? (
        <Carregando />
      ) : (
        <FormGasto {...dados} />
      )}
    </>
  );
}

function FormGasto({ viagem, gasto }: { viagem: Viagem; gasto: Gasto | null }) {
  const router = useRouter();
  const { sessao } = useSessao();
  const meuId = sessao?.user.id;

  const [valorTexto, setValorTexto] = useState(valorParaCampo(gasto?.valor ?? null));
  const [moeda, setMoeda] = useState(gasto?.moeda ?? 'BRL');
  const [trocandoMoeda, setTrocandoMoeda] = useState(false);
  const [cotacaoTexto, setCotacaoTexto] = useState(cotacaoParaCampo(gasto?.cotacao ?? null));
  const [categoria, setCategoria] = useState<Categoria | null>(gasto?.categoria ?? null);
  const [data, setData] = useState<DataISO | null>(gasto?.data_compra ?? hojeISO());
  const [pagoPor, setPagoPor] = useState<string | null>(gasto ? gasto.pago_por_id : (meuId ?? null));
  const [qtd, setQtd] = useState(gasto?.qtd_pessoas ?? Math.max(1, viagem.participantes.length));
  const [descricao, setDescricao] = useState(gasto?.descricao ?? '');
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  // Gasto que veio de um trecho/hospedagem só é editado na origem (decisão 3)
  if (gasto?.trecho_id || gasto?.hospedagem_id) {
    const doTrecho = !!gasto.trecho_id;
    return (
      <Tela>
        <ThemedText>
          Este gasto vem {doTrecho ? 'de um trecho' : 'de uma hospedagem'} do roteiro e só pode ser alterado lá.
        </ThemedText>
        <Botao
          titulo={doTrecho ? 'Editar no trecho' : 'Editar na hospedagem'}
          onPress={() =>
            router.replace({
              pathname: doTrecho ? '/trecho' : '/hospedagem',
              params: { viagem: viagem.id, id: (doTrecho ? gasto.trecho_id : gasto.hospedagem_id)! },
            })
          }
        />
      </Tela>
    );
  }

  const hoje = hojeISO();
  const compra = categoria === 'passagem' || categoria === 'hospedagem';

  async function salvar() {
    setErro(null);
    const valor = lerValor(valorTexto);
    if (valor == null) return setErro('Informe o valor. Ex.: 89,90');
    if (!categoria) return setErro('Escolha a categoria.');
    if (!data) return setErro('Escolha a data.');

    setSalvando(true);
    try {
      const c = await resolverCotacao(moeda, data, cotacaoTexto);
      await salvarGasto(
        {
          viagem_id: viagem.id,
          categoria,
          descricao: descricao.trim() || null,
          valor,
          moeda,
          cotacao: c?.cotacao ?? null,
          cotacao_data: c?.cotacao_data ?? null,
          valor_brl: c ? paraReais(valor, c.cotacao) : valor,
          data_compra: data,
          pago_por_id: pagoPor,
          qtd_pessoas: qtd,
        },
        gasto?.id
      );
      router.back();
    } catch (e) {
      setErro(mensagemDeErro(e));
      setSalvando(false);
    }
  }

  function confirmarExclusao() {
    if (!gasto) return;
    Alert.alert('Excluir gasto?', 'Isso não pode ser desfeito.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: async () => {
          try {
            await excluirGasto(gasto.id);
            router.back();
          } catch (e) {
            setErro(mensagemDeErro(e));
          }
        },
      },
    ]);
  }

  return (
    <Tela>
      <View>
        <ThemedText type="sobrelinha" themeColor="ferrugem">
          {viagem.nome}
        </ThemedText>
        <ThemedText type="subtitle" accessibilityRole="header">
          {gasto ? 'Editar gasto' : 'Registrar gasto'}
        </ThemedText>
      </View>

      <View style={styles.cartaoValor}>
        <ThemedText type="sobrelinha" style={{ color: Marinho.textoSuave }}>
          Valor
        </ThemedText>
        <View style={styles.valor}>
          <ThemedText style={styles.simbolo}>{moeda === 'BRL' ? 'R$' : moeda}</ThemedText>
          <Campo
            value={valorTexto}
            onChangeText={setValorTexto}
            placeholder="0,00"
            placeholderTextColor={Marinho.textoSuave}
            selectionColor={Marinho.textoSuave}
            keyboardType="decimal-pad"
            autoFocus={!gasto}
            style={styles.campoValor}
            accessibilityLabel="Valor"
          />
          <Pressable
            onPress={() => setTrocandoMoeda((x) => !x)}
            accessibilityRole="button"
            accessibilityLabel={`Moeda: ${moeda}`}
            accessibilityHint="Mostra as moedas"
            accessibilityState={{ expanded: trocandoMoeda }}
            hitSlop={6}
            style={({ pressed }) => [styles.moeda, { opacity: pressed ? 0.8 : 1 }]}>
            <ThemedText type="smallBold" style={{ color: Marinho.fundo }}>
              {moeda}
            </ThemedText>
            <Icone nome="abaixo" tamanho={18} cor={Marinho.fundo} />
          </Pressable>
        </View>
        <Conversao
          valorTexto={valorTexto}
          moeda={moeda}
          data={data}
          cotacaoTexto={cotacaoTexto}
          aoMudarCotacao={setCotacaoTexto}
          cor={Marinho.texto}
        />
      </View>
      {trocandoMoeda && (
        <CampoMoeda
          moeda={moeda}
          aoMudar={(m) => {
            setMoeda(m);
            setTrocandoMoeda(false);
          }}
        />
      )}

      <Secao titulo="Categoria">
        <Chips opcoes={CATEGORIAS} valor={categoria} aoMudar={setCategoria} />
      </Secao>

      <Secao titulo={compra ? 'Data da compra' : 'Data'}>
        <CampoData
          valor={data}
          aoMudar={setData}
          atalhos={[
            { rotulo: 'Hoje', data: hoje },
            { rotulo: 'Ontem', data: somarDias(hoje, -1) },
          ]}
          rotuloAcessivel="Data do gasto"
        />
      </Secao>

      {viagem.participantes.length > 1 && (
        <Secao titulo="Quem pagou">
          <Chips
            opcoes={viagem.participantes.map((p) => ({ valor: p.usuario_id, rotulo: nomeParticipante(p, meuId) }))}
            valor={pagoPor}
            aoMudar={setPagoPor}
          />
        </Secao>
      )}

      <View style={styles.linha}>
        <ThemedText type="smallBold" style={{ flex: 1, fontSize: 13 }}>
          Cobre quantas pessoas?
        </ThemedText>
        <Contador valor={qtd} aoMudar={setQtd} rotulo="pessoas" />
      </View>

      <Secao titulo="Descrição (opcional)">
        <Campo
          value={descricao}
          onChangeText={setDescricao}
          placeholder="Ex.: jantar no Don Julio"
          accessibilityLabel="Descrição"
        />
      </Secao>

      <View style={{ flex: 1 }} />
      <MensagemErro>{erro}</MensagemErro>
      <Botao titulo={gasto ? 'Salvar alterações' : 'Salvar gasto'} onPress={salvar} carregando={salvando} />
      {gasto && <Botao titulo="Excluir gasto" variante="texto" onPress={confirmarExclusao} />}
    </Tela>
  );
}

const styles = StyleSheet.create({
  valor: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  cartaoValor: { backgroundColor: Marinho.fundo, borderRadius: Radius.lg, padding: Spacing.three, gap: Spacing.one },
  simbolo: { color: Marinho.texto, fontFamily: Fonts.forte, fontSize: 28, lineHeight: 36 },
  campoValor: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: Marinho.texto,
    fontFamily: Fonts.forte,
    fontSize: 34,
  },
  moeda: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: Radius.sm,
    backgroundColor: Marinho.texto,
  },
  linha: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
});
