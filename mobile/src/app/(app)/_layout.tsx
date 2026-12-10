import { Stack } from 'expo-router';

import { useSessao } from '@/ctx/sessao';

export default function AppLayout() {
  const { perfil } = useSessao();
  const perfilCompleto = !!perfil?.nome?.trim();

  return (
    <Stack screenOptions={{ headerBackButtonDisplayMode: 'minimal' }}>
      <Stack.Protected guard={perfilCompleto}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="nova-viagem" options={{ presentation: 'modal', title: 'Nova viagem' }} />
        <Stack.Screen name="viagem/[id]" options={{ title: '' }} />
        <Stack.Screen name="editar-viagem" options={{ presentation: 'modal', title: 'Editar viagem' }} />
        <Stack.Screen name="convidar-amigo" options={{ presentation: 'modal', title: 'Convidar amigo' }} />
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
