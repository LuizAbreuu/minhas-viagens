/**
 * Explica os lembretes antes do pedido de permissão do celular (PRD 3.7).
 * Aparece uma vez, entre a criação da viagem e o roteiro. Parâmetro: viagem.
 */
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { ThemedText } from '@/components/themed-text';
import { Botao, Cartao, Tela } from '@/components/ui';
import { TIPOS_AVISO, ativarNotificacoes, marcarExplicacaoVista } from '@/lib/notificacoes';

export default function TelaPermitirNotificacoes() {
  const router = useRouter();
  const { viagem } = useLocalSearchParams<{ viagem: string }>();
  const [pedindo, setPedindo] = useState(false);

  function seguir() {
    marcarExplicacaoVista();
    router.replace({ pathname: '/viagem/[id]', params: { id: viagem } });
  }

  async function ativar() {
    setPedindo(true);
    try {
      await ativarNotificacoes();
    } catch (e) {
      // Sem internet, por exemplo: o app registra de novo na próxima abertura
      console.warn('Push: falha ao ativar', e);
    }
    seguir();
  }

  return (
    <>
      <Stack.Screen options={{ title: 'Lembretes', headerBackVisible: false }} />
      <Tela>
        <ThemedText type="subtitle">Quer ser lembrado da viagem?</ThemedText>
        <ThemedText themeColor="textSecondary">O app avisa no celular:</ThemedText>
        {TIPOS_AVISO.map((a) => (
          <Cartao key={a.valor}>
            <ThemedText type="smallBold">{a.rotulo}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {a.detalhe}
            </ThemedText>
          </Cartao>
        ))}
        <ThemedText type="small" themeColor="textSecondary">
          Dá para desligar cada aviso em Perfil → Notificações.
        </ThemedText>
        <Botao titulo="Ativar lembretes" onPress={ativar} carregando={pedindo} />
        <Botao titulo="Agora não" variante="texto" onPress={seguir} disabled={pedindo} />
      </Tela>
    </>
  );
}
