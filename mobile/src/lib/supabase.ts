import 'expo-sqlite/localStorage/install';

import { createClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!url || !publishableKey) {
  throw new Error(
    'Faltam EXPO_PUBLIC_SUPABASE_URL e EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY. Copie mobile/.env.example para mobile/.env.'
  );
}

export const supabase = createClient(url, publishableKey, {
  auth: {
    storage: localStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// Renova o token só com o app em primeiro plano
AppState.addEventListener('change', (state) => {
  if (state === 'active') supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});

/** Mensagem legível para erros do Supabase/rede. */
export function mensagemDeErro(e: unknown): string {
  if (e && typeof e === 'object' && 'message' in e && typeof e.message === 'string') {
    const m = e.message;
    if (/rate limit/i.test(m)) return 'Muitas tentativas. Espere alguns minutos e tente de novo.';
    if (/invalid login credentials/i.test(m)) return 'E-mail ou senha incorretos.';
    if (/already registered|already been registered/i.test(m)) {
      return 'Já existe uma conta com este e-mail. Toque em Entrar e use sua senha.';
    }
    if (/email not confirmed/i.test(m)) {
      return 'O Supabase ainda exige confirmação de e-mail. Desligue "Confirm email" no painel e tente de novo.';
    }
    if (/password should be at least/i.test(m)) return 'Senha muito curta.';
    if (/weak.?password|password is known/i.test(m)) return 'Senha muito fraca. Escolha outra.';
    if (/expired|invalid/i.test(m) && /token|otp/i.test(m)) return 'Código inválido ou expirado.';
    if (/network|fetch/i.test(m)) return 'Sem conexão. Verifique a internet e tente de novo.';
    return m;
  }
  return 'Algo deu errado. Tente de novo.';
}
