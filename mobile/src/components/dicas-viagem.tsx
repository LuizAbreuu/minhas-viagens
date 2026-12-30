/**
 * Aba Dicas da viagem (PRD 3.8): dicas dos amigos para o destino.
 * Salvar na viagem -> "Quero fazer"; depois "Fui" e "Recomendo".
 * O selo "Fui e recomendo" mostra quem, entre você e seus amigos, recomenda.
 */
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icone } from '@/components/icone';
import { CartaoDica } from '@/components/lista-dicas';
import { ThemedText } from '@/components/themed-text';
import { Botao, Cartao, Chips, MensagemErro, Pilula, TituloSecao } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  CATEGORIAS_DICA,
  marcarDica,
  removerDicaSalva,
  type CategoriaDica,
  type DicaDaViagem,
} from '@/lib/dicas';
import { mensagemDeErro } from '@/lib/supabase';

type Filtro = CategoriaDica | 'todas';

export function DicasViagem({
  viagemId,
  cidadeNome,
  meuId,
  dicas,
  aoMudar,
  aoAdicionarAmigos,
}: {
  viagemId: string;
  cidadeNome: string;
  meuId: string;
  dicas: DicaDaViagem[];
  aoMudar: () => Promise<void>;
  aoAdicionarAmigos: () => void;
}) {
  const [filtro, setFiltro] = useState<Filtro>('todas');
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  if (dicas.length === 0) {
    return (
      <Cartao style={styles.vazio}>
        <ThemedText type="smallBold">Nenhuma dica de amigos para {cidadeNome} ainda</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Quando seus amigos deixarem dicas desta cidade, elas aparecem aqui.
        </ThemedText>
        <Botao titulo="Adicionar amigos" variante="secundario" onPress={aoAdicionarAmigos} />
      </Cartao>
    );
  }

  async function executar(id: string, acao: () => Promise<void>) {
    setOcupado(id);
    setErro(null);
    try {
      await acao();
      await aoMudar();
    } catch (e) {
      setErro(mensagemDeErro(e));
    } finally {
      setOcupado(null);
    }
  }

  const autores = new Set(dicas.map((d) => d.autor_id)).size;
  const categorias = CATEGORIAS_DICA.filter((c) => dicas.some((d) => d.categoria === c.valor));
  const filtradas = dicas.filter((d) => filtro === 'todas' || d.categoria === filtro);
  const salvas = filtradas.filter((d) => d.salva);
  const outras = filtradas.filter((d) => !d.salva);

  const cartao = (d: DicaDaViagem) => (
    <CartaoDica key={d.id} dica={d} autorNome={d.autor_nome}>
      <Selo nomes={d.recomendado_por} />
      <Acoes
        dica={d}
        ocupado={ocupado === d.id}
        aoMarcar={(status, recomendo) => executar(d.id, () => marcarDica(d.id, viagemId, meuId, status, recomendo))}
        aoRemover={() => executar(d.id, () => removerDicaSalva(d.id, viagemId, meuId))}
      />
    </CartaoDica>
  );

  return (
    <View style={styles.aba}>
      <TituloSecao detalhe={`${dicas.length} ${dicas.length === 1 ? 'dica' : 'dicas'}`}>
        {autores === 1 ? 'Dicas de 1 amigo' : `Dicas de ${autores} amigos`}
      </TituloSecao>
      {categorias.length > 1 && (
        <Chips opcoes={[{ valor: 'todas' as Filtro, rotulo: 'Todas' }, ...categorias]} valor={filtro} aoMudar={setFiltro} />
      )}
      <MensagemErro>{erro}</MensagemErro>

      {salvas.length > 0 && (
        <View style={styles.secao}>
          <TituloSecao detalhe={`${salvas.length} ${salvas.length === 1 ? 'salva' : 'salvas'}`}>Quero fazer</TituloSecao>
          {salvas.map(cartao)}
        </View>
      )}
      {outras.length > 0 && (
        <View style={styles.secao}>
          {salvas.length > 0 && <TituloSecao>Mais dicas</TituloSecao>}
          {outras.map(cartao)}
        </View>
      )}
    </View>
  );
}

function Selo({ nomes }: { nomes: string[] }) {
  const t = useTheme();
  if (nomes.length === 0) return null;
  // "Bruno, Ana e você": você sempre por último
  const pessoas = [...nomes.filter((n) => n !== 'Você'), ...(nomes.includes('Você') ? ['você'] : [])];
  const lista = pessoas.length === 1 ? pessoas[0] : `${pessoas.slice(0, -1).join(', ')} e ${pessoas.at(-1)}`;
  return (
    <ThemedText type="small" style={{ color: t.verde }}>
      👍 Fui e recomendo: {lista.charAt(0).toUpperCase() + lista.slice(1)}
    </ThemedText>
  );
}

function Acoes({
  dica,
  ocupado,
  aoMarcar,
  aoRemover,
}: {
  dica: DicaDaViagem;
  ocupado: boolean;
  aoMarcar: (status: 'quero_ir' | 'fui', recomendo?: boolean | null) => void;
  aoRemover: () => void;
}) {
  if (!dica.salva) {
    return (
      <Pressable
        onPress={() => aoMarcar('quero_ir')}
        disabled={ocupado}
        accessibilityRole="button"
        accessibilityState={{ busy: ocupado }}
        style={({ pressed }) => [styles.salvar, { opacity: pressed || ocupado ? 0.5 : 1 }]}>
        <Icone nome="salvar" />
        <ThemedText type="smallBold" style={{ fontSize: 13 }}>
          Salvar na viagem
        </ThemedText>
      </Pressable>
    );
  }

  if (dica.salva === 'quero_ir') {
    return (
      <View style={styles.acoes}>
        <Pilula>Quero ir</Pilula>
        <Botao titulo="Marcar como fui" variante="texto" style={styles.acao} disabled={ocupado} onPress={() => aoMarcar('fui')} />
        <Botao titulo="Remover" variante="texto" style={styles.acao} disabled={ocupado} onPress={aoRemover} />
      </View>
    );
  }

  return (
    <View style={styles.acoes}>
      <Chips
        opcoes={[
          { valor: 'sim', rotulo: '👍 Recomendo' },
          { valor: 'nao', rotulo: 'Não recomendo' },
        ]}
        valor={dica.recomendo == null ? null : dica.recomendo ? 'sim' : 'nao'}
        aoMudar={(v) => !ocupado && aoMarcar('fui', v === 'sim')}
      />
      <Botao titulo="Ainda não fui" variante="texto" style={styles.acao} disabled={ocupado} onPress={() => aoMarcar('quero_ir')} />
    </View>
  );
}

const styles = StyleSheet.create({
  aba: { gap: Spacing.three },
  secao: { gap: Spacing.two },
  vazio: { padding: Spacing.four, gap: Spacing.two },
  salvar: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one, minHeight: 40, alignSelf: 'flex-start' },
  acao: { paddingHorizontal: Spacing.one },
  acoes: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.two },
});
