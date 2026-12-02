/**
 * Novo trecho / editar trecho (PRD 3.3, fluxo A do docs/telas-e-fluxos).
 * Parâmetros: viagem (obrigatório), id (editar) ou voltaDe (pré-preenche a
 * volta invertendo origem e destino do trecho de ida).
 */
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import {
  CampoCidade,
  CampoData,
  CampoHora,
  CampoTerminal,
  CamposValor,
  Secao,
  erroDoValor,
  estadoDoValor,
  valorDoEstado,
  type EstadoValor,
} from '@/components/campos-roteiro';
import { ThemedText } from '@/components/themed-text';
import { Botao, Campo, Carregando, Chips, MensagemErro, Tela } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useSessao } from '@/ctx/sessao';
import type { Cidade } from '@/lib/cidades';
import { diaMes, somarDias, type DataISO } from '@/lib/datas';
import { local, normalizarHora, paraInstante } from '@/lib/fuso';
import {
  TERMINAL_DO_TIPO,
  TIPOS_TRECHO,
  buscarTrecho,
  excluirTrecho,
  salvarTrecho,
  type Terminal,
  type TipoTrecho,
  type Trecho,
} from '@/lib/roteiro';
import { mensagemDeErro } from '@/lib/supabase';
import { buscarViagem, type Viagem } from '@/lib/viagens';

type Params = { viagem: string; id?: string; voltaDe?: string };

export default function TelaTrecho() {
  const router = useRouter();
  const { viagem: viagemId, id, voltaDe } = useLocalSearchParams<Params>();
  const [dados, setDados] = useState<{ viagem: Viagem; trecho: Trecho | null; ida: Trecho | null } | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      buscarViagem(viagemId),
      id ? buscarTrecho(id) : Promise.resolve(null),
      voltaDe ? buscarTrecho(voltaDe) : Promise.resolve(null),
    ])
      .then(([viagem, trecho, ida]) => {
        if (!viagem || (id && !trecho)) setErro('Trecho não encontrado.');
        else setDados({ viagem, trecho, ida });
      })
      .catch((e) => setErro(mensagemDeErro(e)));
  }, [viagemId, id, voltaDe]);

  const titulo = id ? 'Editar trecho' : voltaDe ? 'Volta' : 'Novo trecho';

  return (
    <>
      <Stack.Screen
        options={{
          title: titulo,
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
        <FormTrecho {...dados} />
      )}
    </>
  );
}

function FormTrecho({ viagem, trecho, ida }: { viagem: Viagem; trecho: Trecho | null; ida: Trecho | null }) {
  const router = useRouter();
  const { sessao } = useSessao();
  const usuarioId = sessao?.user.id ?? '';

  // Valores iniciais: edição, volta (invertida) ou trecho novo
  const partidaLocal = trecho ? local(trecho.partida_em, trecho.origem.fuso_horario) : null;
  const chegadaLocal = trecho?.chegada_em ? local(trecho.chegada_em, trecho.destino.fuso_horario) : null;

  const [tipo, setTipo] = useState<TipoTrecho>(trecho?.tipo ?? ida?.tipo ?? 'aviao');
  const [origem, setOrigem] = useState<Cidade | null>(trecho?.origem ?? ida?.destino ?? null);
  const [destino, setDestino] = useState<Cidade | null>(
    trecho?.destino ?? ida?.origem ?? (viagem.cidade as Cidade)
  );
  const [origemTerminal, setOrigemTerminal] = useState<Terminal | null>(
    trecho?.origem_terminal ?? ida?.destino_terminal ?? null
  );
  const [destinoTerminal, setDestinoTerminal] = useState<Terminal | null>(
    trecho?.destino_terminal ?? ida?.origem_terminal ?? null
  );
  const [dataPartida, setDataPartida] = useState<DataISO | null>(
    partidaLocal?.data ?? (ida ? viagem.data_volta : viagem.data_ida)
  );
  const [horaPartida, setHoraPartida] = useState(partidaLocal?.hora ?? '');
  const [dataChegada, setDataChegada] = useState<DataISO | null>(chegadaLocal?.data ?? null);
  const [horaChegada, setHoraChegada] = useState(chegadaLocal?.hora ?? '');
  const [companhia, setCompanhia] = useState(trecho?.companhia ?? ida?.companhia ?? '');
  const [numero, setNumero] = useState(trecho?.numero ?? '');
  const [codigo, setCodigo] = useState(trecho?.codigo_reserva ?? '');
  const [valor, setValor] = useState<EstadoValor>(estadoDoValor(trecho, viagem.participantes.length));
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const tipoTerminal = TERMINAL_DO_TIPO[tipo];
  const atalhosPartida = [
    { rotulo: `Ida · ${diaMes(viagem.data_ida)}`, data: viagem.data_ida },
    ...(viagem.data_volta !== viagem.data_ida
      ? [{ rotulo: `Volta · ${diaMes(viagem.data_volta)}`, data: viagem.data_volta }]
      : []),
  ];

  function mudarTipo(t: TipoTrecho) {
    if (TERMINAL_DO_TIPO[t] !== tipoTerminal) {
      setOrigemTerminal(null);
      setDestinoTerminal(null);
    }
    setTipo(t);
  }

  function mudarOrigem(c: Cidade | null) {
    setOrigem(c);
    setOrigemTerminal(null);
  }

  function mudarDestino(c: Cidade | null) {
    setDestino(c);
    setDestinoTerminal(null);
  }

  function mudarDataPartida(d: DataISO | null) {
    setDataPartida(d);
    setDataChegada(null); // volta para "mesmo dia"
  }

  async function salvar() {
    setErro(null);
    if (!origem || !destino) return setErro('Escolha as cidades de origem e de destino.');
    if (!dataPartida) return setErro('Escolha o dia da partida.');
    const hp = normalizarHora(horaPartida);
    if (!hp) return setErro('Informe a hora da partida (ex.: 22:10).');

    const partidaEm = paraInstante(dataPartida, hp, origem.fuso_horario);
    let chegadaEm: string | null = null;
    if (horaChegada.trim()) {
      const hc = normalizarHora(horaChegada);
      if (!hc) return setErro('Hora de chegada inválida.');
      chegadaEm = paraInstante(dataChegada ?? dataPartida, hc, destino.fuso_horario);
      if (new Date(chegadaEm) < new Date(partidaEm)) {
        return setErro('A chegada ficou antes da partida. Confira o dia da chegada.');
      }
    }

    const erroValor = erroDoValor(valor);
    if (erroValor) return setErro(erroValor);

    setSalvando(true);
    try {
      const novoId = await salvarTrecho(
        {
          viagem_id: viagem.id,
          tipo,
          origem_cidade_id: origem.id,
          destino_cidade_id: destino.id,
          origem_terminal_id: tipoTerminal ? (origemTerminal?.id ?? null) : null,
          destino_terminal_id: tipoTerminal ? (destinoTerminal?.id ?? null) : null,
          partida_em: partidaEm,
          chegada_em: chegadaEm,
          companhia: companhia.trim() || null,
          numero: numero.trim() || null,
          codigo_reserva: codigo.trim().toUpperCase() || null,
          ...(await valorDoEstado(valor, trecho?.pago_por_id ?? usuarioId)),
        },
        trecho?.id
      );

      // Trecho de ida novo → oferece já cadastrar a volta (fluxo A)
      if (!trecho && !ida && viagem.data_volta !== viagem.data_ida) {
        Alert.alert('Adicionar a volta?', 'Origem e destino já vêm invertidos.', [
          { text: 'Agora não', style: 'cancel', onPress: () => router.back() },
          {
            text: 'Adicionar volta',
            onPress: () =>
              router.replace({ pathname: '/trecho', params: { viagem: viagem.id, voltaDe: novoId } }),
          },
        ]);
      } else {
        router.back();
      }
    } catch (e) {
      setErro(mensagemDeErro(e));
      setSalvando(false);
    }
  }

  function confirmarExclusao() {
    if (!trecho) return;
    const aviso = trecho.valor != null ? ' O gasto de passagem ligado a ele também será excluído.' : '';
    Alert.alert('Excluir trecho?', `Isso não pode ser desfeito.${aviso}`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: async () => {
          try {
            await excluirTrecho(trecho.id);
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
      <Secao titulo="Transporte">
        <Chips opcoes={TIPOS_TRECHO} valor={tipo} aoMudar={mudarTipo} />
      </Secao>

      <Secao titulo="Saindo de">
        <CampoCidade valor={origem} aoMudar={mudarOrigem} rotuloAcessivel="Cidade de origem" />
        {origem && tipoTerminal && (
          <CampoTerminal
            cidade={origem}
            tipo={tipoTerminal}
            valor={origemTerminal}
            aoMudar={setOrigemTerminal}
            usuarioId={usuarioId}
          />
        )}
      </Secao>

      <Secao titulo="Indo para">
        <CampoCidade valor={destino} aoMudar={mudarDestino} rotuloAcessivel="Cidade de destino" />
        {destino && tipoTerminal && (
          <CampoTerminal
            cidade={destino}
            tipo={tipoTerminal}
            valor={destinoTerminal}
            aoMudar={setDestinoTerminal}
            usuarioId={usuarioId}
          />
        )}
      </Secao>

      <Secao titulo="Partida">
        <CampoData
          valor={dataPartida}
          aoMudar={mudarDataPartida}
          atalhos={atalhosPartida}
          rotuloAcessivel="Data da partida"
        />
        <View style={styles.hora}>
          <CampoHora valor={horaPartida} aoMudar={setHoraPartida} rotuloAcessivel="Hora da partida" />
          {origem && (
            <ThemedText type="small" themeColor="textSecondary" style={{ flex: 1 }}>
              horário de {origem.nome}
            </ThemedText>
          )}
        </View>
      </Secao>

      <Secao titulo="Chegada (opcional)">
        {dataPartida && (
          <CampoData
            key={dataPartida}
            valor={dataChegada ?? dataPartida}
            aoMudar={setDataChegada}
            atalhos={[
              { rotulo: 'Mesmo dia', data: dataPartida },
              { rotulo: 'Dia seguinte', data: somarDias(dataPartida, 1) },
            ]}
            rotuloAcessivel="Data da chegada"
          />
        )}
        <View style={styles.hora}>
          <CampoHora valor={horaChegada} aoMudar={setHoraChegada} rotuloAcessivel="Hora da chegada" />
          {destino && (
            <ThemedText type="small" themeColor="textSecondary" style={{ flex: 1 }}>
              horário de {destino.nome}
            </ThemedText>
          )}
        </View>
      </Secao>

      <Secao titulo="Reserva">
        <Campo
          value={companhia}
          onChangeText={setCompanhia}
          placeholder={tipo === 'aviao' ? 'Companhia aérea' : tipo === 'onibus' ? 'Viação' : 'Empresa (opcional)'}
          accessibilityLabel="Companhia"
        />
        <Campo
          value={numero}
          onChangeText={setNumero}
          placeholder={tipo === 'aviao' ? 'Número do voo (ex.: LA 8040)' : 'Número ou linha (opcional)'}
          autoCapitalize="characters"
          accessibilityLabel="Número do voo ou linha"
        />
        <Campo
          value={codigo}
          onChangeText={setCodigo}
          placeholder="Código da reserva (opcional)"
          autoCapitalize="characters"
          autoCorrect={false}
          accessibilityLabel="Código da reserva"
        />
      </Secao>

      <Secao titulo="Quanto custou">
        <CamposValor estado={valor} aoMudar={setValor} rotuloMilhas="milhas" />
      </Secao>

      <MensagemErro>{erro}</MensagemErro>
      <Botao titulo={trecho ? 'Salvar alterações' : 'Salvar trecho'} onPress={salvar} carregando={salvando} />
      {trecho && <Botao titulo="Excluir trecho" variante="texto" onPress={confirmarExclusao} />}
    </Tela>
  );
}

const styles = StyleSheet.create({
  hora: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.three },
});
