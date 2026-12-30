import { DMSans_400Regular } from '@expo-google-fonts/dm-sans/400Regular';
import { DMSans_700Bold } from '@expo-google-fonts/dm-sans/700Bold';
import { InstrumentSerif_400Regular } from '@expo-google-fonts/instrument-serif/400Regular';
import { useFonts } from 'expo-font';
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
  const [fontesProntas, erroFontes] = useFonts({
    DMSans_400Regular,
    DMSans_700Bold,
    InstrumentSerif_400Regular,
  });
  const base = esquema === 'dark' ? DarkTheme : DefaultTheme;
  const tema = {
    ...base,
    colors: { ...base.colors, primary: c.accent, background: c.background, card: c.background, text: c.text, border: c.border },
  };

  return (
    <ThemeProvider value={tema}>
      <SessaoProvider>
        {/* Se as fontes falharem, o app abre com a fonte do sistema */}
        <Navegacao pronto={fontesProntas || !!erroFontes} />
      </SessaoProvider>
    </ThemeProvider>
  );
}

function Navegacao({ pronto }: { pronto: boolean }) {
  const { sessao, carregando } = useSessao();

  const aguardando = carregando || !pronto;

  useEffect(() => {
    if (!aguardando) SplashScreen.hideAsync();
  }, [aguardando]);

  if (aguardando) return null; // a splash continua visível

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
