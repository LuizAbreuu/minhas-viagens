/**
 * Editar a viagem (aba Sobre): nome, destino, datas e observações.
 * Dono e editor podem; o banco confere. Parâmetro: id.
 */
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';

import { CalendarioIntervalo } from '@/components/calendario-intervalo';
import { CampoCidade, Secao } from '@/components/campos-roteiro';
import { ThemedText } from '@/components/themed-text';
import { Botao, Campo, Carregando, MensagemErro, Tela } from '@/components/ui';
import type { Cidade } from '@/lib/cidades';
import { intervalo, noites, type DataISO } from '@/lib/datas';
import { mensagemDeErro } from '@/lib/supabase';
import { buscarViagem, editarViagem, type Viagem } from '@/lib/viagens';

export default function TelaEditarViagem() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [viagem, setViagem] = useState<Viagem | null | undefined>(undefined);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    buscarViagem(id)
      .then(setViagem)
      .catch((e) => setErro(mensagemDeErro(e)));
  }, [id]);

  return (
    <>
      <Stack.Screen
        options={{
          title: 'Editar viagem',
          headerLeft: () => <Botao titulo="Cancelar" variante="texto" onPress={() => router.back()} />,
        }}
      />
      {erro || viagem === null ? (
        <Tela>
          <MensagemErro>{erro ?? 'Viagem não encontrada.'}</MensagemErro>
        </Tela>
      ) : !viagem ? (
        <Carregando />
      ) : (
        <FormViagem viagem={viagem} />
      )}
    </>
  );
}

function FormViagem({ viagem }: { viagem: Viagem }) {
  const router = useRouter();
  const [nome, setNome] = useState(viagem.nome);
  const [cidade, setCidade] = useState<Cidade | null>(viagem.cidade);
  const [ida, setIda] = useState<DataISO | null>(viagem.data_ida);
  const [volta, setVolta] = useState<DataISO | null>(viagem.data_volta);
  const [observacoes, setObservacoes] = useState(viagem.observacoes ?? '');
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function salvar() {
    setErro(null);
    if (!nome.trim()) return setErro('Dê um nome para a viagem.');
    if (!cidade) return setErro('Escolha o destino.');
    if (!ida || !volta) return setErro('Escolha a data de ida e a de volta.');

    setSalvando(true);
    try {
      await editarViagem(viagem.id, {
        nome: nome.trim(),
        cidadeId: cidade.id,
        dataIda: ida,
        dataVolta: volta,
        observacoes: observacoes.trim() || null,
      });
      router.back();
    } catch (e) {
      setErro(mensagemDeErro(e));
      setSalvando(false);
    }
  }

  const n = ida && volta ? noites(ida, volta) : 0;

  return (
    <Tela>
      <Secao titulo="Nome">
        <Campo value={nome} onChangeText={setNome} maxLength={80} accessibilityLabel="Nome da viagem" />
      </Secao>

      <Secao titulo="Destino">
        <CampoCidade valor={cidade} aoMudar={setCidade} rotuloAcessivel="Cidade de destino" />
      </Secao>

      <Secao titulo="Datas">
        <CalendarioIntervalo
          ida={ida}
          volta={volta}
          aoMudar={(i, v) => {
            setIda(i);
            setVolta(v);
          }}
        />
        <ThemedText type="small" themeColor="textSecondary">
          {ida && volta
            ? `${intervalo(ida, volta)} · ${n === 0 ? 'bate e volta' : `${n} ${n === 1 ? 'noite' : 'noites'}`}`
            : ida
              ? 'Agora toque na data de volta.'
              : 'Toque na data de ida e depois na de volta.'}
        </ThemedText>
        {ida && !volta && <Botao titulo="Volta no mesmo dia" variante="texto" onPress={() => setVolta(ida)} />}
      </Secao>

      <Secao titulo="Observações (opcional)">
        <Campo
          value={observacoes}
          onChangeText={setObservacoes}
          placeholder="Ex.: levar adaptador de tomada, seguro viagem até dia 20…"
          multiline
          maxLength={2000}
          style={{ minHeight: 110, paddingTop: 12, textAlignVertical: 'top' }}
          accessibilityLabel="Observações"
        />
      </Secao>

      <ThemedText type="small" themeColor="textSecondary">
        Mudar datas ou destino reagenda os lembretes de todos os participantes.
      </ThemedText>

      <MensagemErro>{erro}</MensagemErro>
      <Botao titulo="Salvar alterações" onPress={salvar} carregando={salvando} />
    </Tela>
  );
}
