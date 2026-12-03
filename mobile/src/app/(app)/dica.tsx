/**
 * Nova dica / editar dica (PRD 3.8). Só amigos veem.
 * Parâmetros: id (editar) ou cidade (nova dica já com a cidade escolhida).
 * Foto e ponto no mapa ficam para uma próxima entrega.
 */
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';

import { CampoCidade, Secao } from '@/components/campos-roteiro';
import { ThemedText } from '@/components/themed-text';
import { Botao, Campo, Carregando, Chips, MensagemErro, Tela } from '@/components/ui';
import type { Cidade } from '@/lib/cidades';
import { CATEGORIAS_DICA, buscarDica, excluirDica, salvarDica, type CategoriaDica, type Dica } from '@/lib/dicas';
import { mensagemDeErro, supabase } from '@/lib/supabase';

type Params = { id?: string; cidade?: string };

const PRECOS = [
  { valor: '0', rotulo: 'Grátis / não se aplica' },
  { valor: '1', rotulo: '$' },
  { valor: '2', rotulo: '$$' },
  { valor: '3', rotulo: '$$$' },
  { valor: '4', rotulo: '$$$$' },
];

export default function TelaDica() {
  const router = useRouter();
  const { id, cidade: cidadeId } = useLocalSearchParams<Params>();
  const [dados, setDados] = useState<{ dica: Dica | null; cidade: Cidade | null } | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    async function carregar() {
      if (id) {
        const dica = await buscarDica(id);
        if (!dica) return setErro('Dica não encontrada.');
        return setDados({ dica, cidade: dica.cidade });
      }
      if (cidadeId) {
        const { data, error } = await supabase
          .from('cidades')
          .select('id, nome, estado, pais, pais_codigo, fuso_horario')
          .eq('id', cidadeId)
          .maybeSingle<Cidade>();
        if (error) throw error;
        return setDados({ dica: null, cidade: data });
      }
      setDados({ dica: null, cidade: null });
    }
    carregar().catch((e) => setErro(mensagemDeErro(e)));
  }, [id, cidadeId]);

  return (
    <>
      <Stack.Screen
        options={{
          title: id ? 'Editar dica' : 'Nova dica',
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
        <FormDica {...dados} />
      )}
    </>
  );
}

function FormDica({ dica, cidade: cidadeInicial }: { dica: Dica | null; cidade: Cidade | null }) {
  const router = useRouter();
  const [cidade, setCidade] = useState<Cidade | null>(cidadeInicial);
  const [titulo, setTitulo] = useState(dica?.titulo ?? '');
  const [categoria, setCategoria] = useState<CategoriaDica | null>(dica?.categoria ?? null);
  const [preco, setPreco] = useState<string | null>(dica ? String(dica.faixa_preco ?? 0) : null);
  const [descricao, setDescricao] = useState(dica?.descricao ?? '');
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function salvar() {
    setErro(null);
    if (!cidade) return setErro('Escolha a cidade.');
    if (!titulo.trim()) return setErro('Dê um título para a dica. Ex.: Pastéis de Belém');
    if (!categoria) return setErro('Escolha a categoria.');

    setSalvando(true);
    try {
      await salvarDica(
        {
          cidade_id: cidade.id,
          titulo: titulo.trim(),
          descricao: descricao.trim() || null,
          categoria,
          faixa_preco: categoria !== 'evite' && preco && preco !== '0' ? Number(preco) : null,
        },
        dica?.id
      );
      router.back();
    } catch (e) {
      setErro(mensagemDeErro(e));
      setSalvando(false);
    }
  }

  function confirmarExclusao() {
    if (!dica) return;
    Alert.alert('Excluir dica?', 'Seus amigos deixam de ver esta dica. Isso não pode ser desfeito.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: async () => {
          try {
            await excluirDica(dica.id);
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
      <Secao titulo="Cidade">
        <CampoCidade valor={cidade} aoMudar={setCidade} rotuloAcessivel="Cidade da dica" />
      </Secao>

      <Secao titulo="Título">
        <Campo
          value={titulo}
          onChangeText={setTitulo}
          placeholder="Ex.: Pastéis de Belém"
          maxLength={120}
          accessibilityLabel="Título"
        />
      </Secao>

      <Secao titulo="Categoria">
        <Chips opcoes={CATEGORIAS_DICA} valor={categoria} aoMudar={setCategoria} />
      </Secao>

      {categoria !== 'evite' && (
        <Secao titulo="Preço (opcional)">
          <Chips opcoes={PRECOS} valor={preco} aoMudar={setPreco} />
        </Secao>
      )}

      <Secao titulo="Descrição (opcional)">
        <Campo
          value={descricao}
          onChangeText={setDescricao}
          placeholder="O que vale a pena, quando ir, o que pedir…"
          multiline
          maxLength={2000}
          style={{ minHeight: 110, paddingTop: 12, textAlignVertical: 'top' }}
          accessibilityLabel="Descrição"
        />
      </Secao>

      <ThemedText type="small" themeColor="textSecondary">
        Só seus amigos veem esta dica.
      </ThemedText>

      <MensagemErro>{erro}</MensagemErro>
      <Botao titulo={dica ? 'Salvar alterações' : 'Salvar dica'} onPress={salvar} carregando={salvando} />
      {dica && <Botao titulo="Excluir dica" variante="texto" onPress={confirmarExclusao} />}
    </Tela>
  );
}
