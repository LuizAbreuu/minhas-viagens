/**
 * Abre um convite: minhasviagens://convite/CODIGO ou "Entrar com código".
 * Fica fora do grupo (app) para funcionar também sem login: nesse caso o
 * código é guardado e o (app)/_layout volta aqui depois do login e do perfil.
 */
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import { ThemedText } from '@/components/themed-text';
import { Botao, Carregando, MensagemErro, Tela } from '@/components/ui';
import { useSessao } from '@/ctx/sessao';
import { aceitarConvite, guardarConvitePendente } from '@/lib/convites';
import { mensagemDeErro } from '@/lib/supabase';

export default function AbrirConvite() {
  const router = useRouter();
  const { codigo } = useLocalSearchParams<{ codigo: string }>();
  const { sessao, perfil } = useSessao();
  const [erro, setErro] = useState<string | null>(null);
  const tentou = useRef(false);
  const perfilCompleto = !!perfil?.nome?.trim();

  useEffect(() => {
    if (tentou.current || !codigo) return;
    tentou.current = true;

    if (!sessao || !perfilCompleto) {
      guardarConvitePendente(codigo);
      router.replace(sessao ? '/completar-perfil' : '/entrar');
      return;
    }

    aceitarConvite(codigo)
      .then((id) => router.replace({ pathname: '/viagem/[id]', params: { id } }))
      .catch((e) => setErro(mensagemDeErro(e)));
  }, [codigo, sessao, perfilCompleto, router]);

  return (
    <>
      <Stack.Screen options={{ headerShown: true, title: 'Convite' }} />
      {erro ? (
        <Tela>
          <ThemedText type="subtitle">Não deu para entrar</ThemedText>
          <MensagemErro>{erro}</MensagemErro>
          <ThemedText themeColor="textSecondary">
            Confira o código ou peça um convite novo para quem organiza a viagem.
          </ThemedText>
          <Botao titulo="Voltar" variante="secundario" onPress={() => router.replace('/')} />
        </Tela>
      ) : (
        <Carregando />
      )}
    </>
  );
}
