/**
 * Entrar numa viagem com o código do convite (aba Viagens). Funciona no
 * Expo Go, onde o link minhasviagens:// não abre o app.
 */
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';

import { ThemedText } from '@/components/themed-text';
import { Botao, Campo, MensagemErro, Tela } from '@/components/ui';
import { aceitarConvite } from '@/lib/convites';
import { mensagemDeErro } from '@/lib/supabase';

export default function TelaEntrarComCodigo() {
  const router = useRouter();
  const [codigo, setCodigo] = useState('');
  const [entrando, setEntrando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function entrar() {
    if (codigo.replace(/[^a-zA-Z0-9]/g, '').length < 8) return setErro('Digite o código que você recebeu.');
    setErro(null);
    setEntrando(true);
    try {
      const id = await aceitarConvite(codigo);
      router.replace({ pathname: '/viagem/[id]', params: { id } });
    } catch (e) {
      setErro(mensagemDeErro(e));
      setEntrando(false);
    }
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: 'Entrar com código',
          headerLeft: () => <Botao titulo="Cancelar" variante="texto" onPress={() => router.back()} />,
        }}
      />
      <Tela>
        <ThemedText themeColor="textSecondary">
          Digite o código do convite que você recebeu. Ex.: K7QM-A2XP-8N
        </ThemedText>
        <Campo
          value={codigo}
          onChangeText={(t) => {
            setCodigo(t);
            setErro(null);
          }}
          autoCapitalize="characters"
          autoCorrect={false}
          autoFocus
          returnKeyType="go"
          onSubmitEditing={entrar}
          accessibilityLabel="Código do convite"
        />
        <MensagemErro>{erro}</MensagemErro>
        <Botao titulo="Entrar na viagem" onPress={entrar} carregando={entrando} />
      </Tela>
    </>
  );
}
