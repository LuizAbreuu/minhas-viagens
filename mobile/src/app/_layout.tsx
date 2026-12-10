import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { useColorScheme } from 'react-native';

import { Colors } from '@/constants/theme';
import { SessaoProvider, useSessao } from '@/ctx/sessao';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const esquema = useColorScheme();
  const c = Colors[esquema === 'dark' ? 'dark' : 'light'];
  const base = esquema === 'dark' ? DarkTheme : DefaultTheme;
  const tema = {
    ...base,
    colors: { ...base.colors, primary: c.accent, background: c.background, card: c.backgroundElement, text: c.text, border: c.border },
  };

  return (
    <ThemeProvider value={tema}>
      <SessaoProvider>
        <Navegacao />
      </SessaoProvider>
    </ThemeProvider>
  );
}

function Navegacao() {
  const { sessao, carregando } = useSessao();

  useEffect(() => {
    if (!carregando) SplashScreen.hideAsync();
  }, [carregando]);

  if (carregando) return null; // a splash continua visível

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={!!sessao}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      <Stack.Protected guard={!sessao}>
        <Stack.Screen name="entrar" />
      </Stack.Protected>
      {/* Sem guarda: sem login, guarda o código e manda para entrar */}
      <Stack.Screen name="convite/[codigo]" />
    </Stack>
  );
}
