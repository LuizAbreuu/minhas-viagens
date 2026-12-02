/**
 * Nova hospedagem / editar hospedagem (PRD 3.4). Check-in e check-out já vêm
 * com as datas da viagem; o valor por noite aparece enquanto o usuário digita.
 * Parâmetros: viagem (obrigatório), id (editar).
 */
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';

import { CalendarioIntervalo } from '@/components/calendario-intervalo';
import {
  CamposValor,
  Secao,
  erroDoValor,
  estadoDoValor,
  valorDoEstado,
  type EstadoValor,
} from '@/components/campos-roteiro';
import { ThemedText } from '@/components/themed-text';
import { Botao, Campo, Carregando, MensagemErro, Tela } from '@/components/ui';
import { useSessao } from '@/ctx/sessao';
import { intervalo, noites, type DataISO } from '@/lib/datas';
import { buscarHospedagem, excluirHospedagem, salvarHospedagem, type Hospedagem } from '@/lib/roteiro';
import { mensagemDeErro } from '@/lib/supabase';
import { buscarViagem, type Viagem } from '@/lib/viagens';

type Params = { viagem: string; id?: string };

export default function TelaHospedagem() {
  const router = useRouter();
  const { viagem: viagemId, id } = useLocalSearchParams<Params>();
  const [dados, setDados] = useState<{ viagem: Viagem; hospedagem: Hospedagem | null } | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([buscarViagem(viagemId), id ? buscarHospedagem(id) : Promise.resolve(null)])
      .then(([viagem, hospedagem]) => {
        if (!viagem || (id && !hospedagem)) setErro('Hospedagem não encontrada.');
        else setDados({ viagem, hospedagem });
      })
      .catch((e) => setErro(mensagemDeErro(e)));
  }, [viagemId, id]);

  return (
    <>
      <Stack.Screen
        options={{
          title: id ? 'Editar hospedagem' : 'Nova hospedagem',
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
        <FormHospedagem {...dados} />
      )}
    </>
  );
}

function FormHospedagem({ viagem, hospedagem }: { viagem: Viagem; hospedagem: Hospedagem | null }) {
  const router = useRouter();
  const { sessao } = useSessao();
  const [nome, setNome] = useState(hospedagem?.nome ?? '');
  const [endereco, setEndereco] = useState(hospedagem?.endereco ?? '');
  const [checkin, setCheckin] = useState<DataISO | null>(hospedagem?.checkin ?? viagem.data_ida);
  const [checkout, setCheckout] = useState<DataISO | null>(
    hospedagem?.checkout ?? (viagem.data_volta > viagem.data_ida ? viagem.data_volta : null)
  );
  const [codigo, setCodigo] = useState(hospedagem?.codigo_reserva ?? '');
  const [link, setLink] = useState(hospedagem?.link ?? '');
  const [valor, setValor] = useState<EstadoValor>(estadoDoValor(hospedagem, viagem.participantes.length));
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const n = checkin && checkout ? noites(checkin, checkout) : 0;

  async function salvar() {
    setErro(null);
    if (!nome.trim()) return setErro('Informe o nome da hospedagem.');
    if (!checkin || !checkout) return setErro('Escolha o check-in e o check-out.');
    if (n < 1) return setErro('O check-out precisa ser pelo menos um dia depois do check-in.');
    const erroValor = erroDoValor(valor);
    if (erroValor) return setErro(erroValor);

    let linkLimpo = link.trim() || null;
    if (linkLimpo && !/^https?:\/\//i.test(linkLimpo)) linkLimpo = `https://${linkLimpo}`;

    setSalvando(true);
    try {
      await salvarHospedagem(
        {
          viagem_id: viagem.id,
          nome: nome.trim(),
          endereco: endereco.trim() || null,
          checkin,
          checkout,
          codigo_reserva: codigo.trim().toUpperCase() || null,
          link: linkLimpo,
          ...(await valorDoEstado(valor, hospedagem?.pago_por_id ?? sessao?.user.id ?? null)),
        },
        hospedagem?.id
      );
      router.back();
    } catch (e) {
      setErro(mensagemDeErro(e));
      setSalvando(false);
    }
  }

  function confirmarExclusao() {
    if (!hospedagem) return;
    const aviso = hospedagem.valor != null ? ' O gasto de hospedagem ligado a ela também será excluído.' : '';
    Alert.alert('Excluir hospedagem?', `Isso não pode ser desfeito.${aviso}`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: async () => {
          try {
            await excluirHospedagem(hospedagem.id);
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
      <Secao titulo="Onde">
        <Campo
          value={nome}
          onChangeText={setNome}
          placeholder="Nome (hotel, pousada, Airbnb…)"
          autoFocus={!hospedagem}
          accessibilityLabel="Nome da hospedagem"
        />
        <Campo
          value={endereco}
          onChangeText={setEndereco}
          placeholder="Endereço (opcional)"
          accessibilityLabel="Endereço"
        />
      </Secao>

      <Secao titulo="Check-in e check-out">
        <CalendarioIntervalo
          ida={checkin}
          volta={checkout}
          aoMudar={(i, v) => {
            setCheckin(i);
            setCheckout(v);
          }}
        />
        <ThemedText type="smallBold" style={{ textAlign: 'center' }}>
          {checkin && checkout
            ? `${intervalo(checkin, checkout)} · ${n} ${n === 1 ? 'noite' : 'noites'}`
            : checkin
              ? 'Agora escolha o check-out'
              : ' '}
        </ThemedText>
      </Secao>

      <Secao titulo="Reserva">
        <Campo
          value={codigo}
          onChangeText={setCodigo}
          placeholder="Código da reserva (opcional)"
          autoCapitalize="characters"
          autoCorrect={false}
          accessibilityLabel="Código da reserva"
        />
        <Campo
          value={link}
          onChangeText={setLink}
          placeholder="Link da reserva (opcional)"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          accessibilityLabel="Link da reserva"
        />
      </Secao>

      <Secao titulo="Quanto custou">
        <CamposValor estado={valor} aoMudar={setValor} rotuloMilhas="pontos" porNoite={n} />
      </Secao>

      <MensagemErro>{erro}</MensagemErro>
      <Botao titulo={hospedagem ? 'Salvar alterações' : 'Salvar hospedagem'} onPress={salvar} carregando={salvando} />
      {hospedagem && <Botao titulo="Excluir hospedagem" variante="texto" onPress={confirmarExclusao} />}
    </Tela>
  );
}
