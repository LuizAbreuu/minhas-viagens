/**
 * Adicionar amigo pelo e-mail exato ou pelo código de amigo.
 * Primeiro mostra quem foi encontrado; o pedido só vai depois de confirmar.
 */
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Botao, Campo, Cartao, MensagemErro, Rotulo, Tela } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { encontrarPessoa, pedirAmizade, type Pessoa } from '@/lib/amigos';
import { mensagemDeErro } from '@/lib/supabase';

export default function AdicionarAmigo() {
  const router = useRouter();
  const [texto, setTexto] = useState('');
  const [pessoa, setPessoa] = useState<Pessoa | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function buscar() {
    const t = texto.trim();
    if (!t) return;
    setBuscando(true);
    setErro(null);
    setPessoa(null);
    try {
      const p = await encontrarPessoa(t);
      if (p) setPessoa(p);
      else
        setErro(
          t.includes('@')
            ? 'Ninguém encontrado com este e-mail. Confira se é o mesmo que a pessoa usa para entrar no app.'
            : 'Código não encontrado. Confira as letras e os números.'
        );
    } catch (e) {
      setErro(mensagemDeErro(e));
    } finally {
      setBuscando(false);
    }
  }

  async function enviar() {
    if (!pessoa) return;
    setEnviando(true);
    setErro(null);
    try {
      const r = await pedirAmizade(pessoa.id);
      Alert.alert(
        r === 'amigo' ? `Você e ${pessoa.nome} agora são amigos` : 'Pedido enviado',
        r === 'amigo' ? undefined : `${pessoa.nome} vai ver o pedido na aba Amigos.`
      );
      router.back();
    } catch (e) {
      setErro(mensagemDeErro(e));
      setEnviando(false);
    }
  }

  return (
    <Tela>
      <Rotulo>E-mail ou código de amigo</Rotulo>
      <Campo
        value={texto}
        onChangeText={(t) => {
          setTexto(t);
          setPessoa(null);
          setErro(null);
        }}
        placeholder="ana@email.com ou K7QM-A2XP"
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        returnKeyType="search"
        onSubmitEditing={buscar}
        autoFocus
      />
      <ThemedText type="small" themeColor="textSecondary">
        O código aparece na aba Amigos e no Perfil de cada pessoa.
      </ThemedText>

      {!pessoa && <Botao titulo="Buscar" carregando={buscando} disabled={!texto.trim()} onPress={buscar} />}
      <MensagemErro>{erro}</MensagemErro>

      {pessoa && (
        <Cartao style={styles.pessoa}>
          <ThemedText type="smallBold" style={styles.nome}>
            {pessoa.nome}
          </ThemedText>
          <Botao titulo="Enviar pedido de amizade" carregando={enviando} onPress={enviar} />
        </Cartao>
      )}
    </Tela>
  );
}

const styles = StyleSheet.create({
  pessoa: { gap: Spacing.three },
  nome: { fontSize: 18 },
});
