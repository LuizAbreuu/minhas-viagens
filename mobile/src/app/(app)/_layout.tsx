import { Stack, useRouter } from 'expo-router';
import { useEffect } from 'react';

import { Fonts } from '@/constants/theme';
import { useSessao } from '@/ctx/sessao';
import { pegarConvitePendente } from '@/lib/convites';
import { useTheme } from '@/hooks/use-theme';
import { ouvirNotificacoes, registrarAparelho } from '@/lib/notificacoes';

// Link direto para uma tela (ex.: convite -> viagem) deixa as abas embaixo
export const unstable_settings = { anchor: '(tabs)' };

export default function AppLayout() {
  const t = useTheme();
  const router = useRouter();
  const { perfil } = useSessao();
  const perfilCompleto = !!perfil?.nome?.trim();

  // Convite aberto antes do login: segue para ele assim que o perfil estiver ok
  useEffect(() => {
    if (!perfilCompleto) return;
    const codigo = pegarConvitePendente();
    if (codigo) router.push({ pathname: '/convite/[codigo]', params: { codigo } });
  }, [perfilCompleto, router]);

  // Push: mantém o token em dia e abre a viagem do aviso tocado
  useEffect(() => {
    if (!perfilCompleto) return;
    registrarAparelho().catch((e) => console.warn('Push: falha ao registrar o aparelho', e));
    return ouvirNotificacoes((id) => router.push({ pathname: '/viagem/[id]', params: { id } }));
  }, [perfilCompleto, router]);

  return (
    <Stack 
      screenOptions={{
        headerBackButtonDisplayMode: 'minimal',
        headerShadowVisible: false,
        headerTitleAlign: 'center',
        headerTintColor: t.text,
        headerTitleStyle: { fontFamily: Fonts.forte, fontSize: 15 },
      }}>
      <Stack.Protected guard={perfilCompleto}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="nova-viagem" options={{ presentation: 'modal', title: 'Nova viagem' }} />
        <Stack.Screen name="permitir-notificacoes" options={{ presentation: 'modal', title: 'Lembretes' }} />
        <Stack.Screen name="notificacoes" options={{ title: 'Notificações' }} />
        <Stack.Screen name="viagem/[id]" options={{ title: '' }} />
        <Stack.Screen name="editar-viagem" options={{ presentation: 'modal', title: 'Editar viagem' }} />
        <Stack.Screen name="convidar-amigo" options={{ presentation: 'modal', title: 'Convidar amigo' }} />
        <Stack.Screen name="convidar-link" options={{ presentation: 'modal', title: 'Convidar por link' }} />
        <Stack.Screen name="entrar-com-codigo" options={{ presentation: 'modal', title: 'Entrar com código' }} />
        <Stack.Screen name="trecho" options={{ presentation: 'modal', title: 'Trecho' }} />
        <Stack.Screen name="hospedagem" options={{ presentation: 'modal', title: 'Hospedagem' }} />
        <Stack.Screen name="gasto" options={{ presentation: 'modal', title: 'Gasto' }} />
        <Stack.Screen name="adicionar-amigo" options={{ presentation: 'modal', title: 'Adicionar amigo' }} />
        <Stack.Screen name="amigo/[id]" options={{ title: '' }} />
        <Stack.Screen name="minhas-dicas" options={{ title: 'Minhas dicas' }} />
        <Stack.Screen name="dica" options={{ presentation: 'modal', title: 'Dica' }} />
      </Stack.Protected>
      <Stack.Protected guard={!perfilCompleto}>
        <Stack.Screen name="completar-perfil" options={{ title: 'Seu perfil' }} />
      </Stack.Protected>
    </Stack>
  );
}
