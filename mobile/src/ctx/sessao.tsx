import type { Session } from '@supabase/supabase-js';
import { createContext, use, useCallback, useEffect, useState, type PropsWithChildren } from 'react';

import { esquecerAparelho } from '@/lib/notificacoes';
import { supabase } from '@/lib/supabase';

export type Perfil = {
  id: string;
  nome: string;
  email: string | null;
  foto_url: string | null;
  codigo_amigo: string;
};

type Sessao = {
  sessao: Session | null;
  perfil: Perfil | null;
  /** true até sabermos se há sessão salva (e carregarmos o perfil) */
  carregando: boolean;
  recarregarPerfil: () => Promise<void>;
  sair: () => Promise<void>;
};

const SessaoContext = createContext<Sessao | null>(null);

export function useSessao(): Sessao {
  const valor = use(SessaoContext);
  if (!valor) throw new Error('useSessao precisa estar dentro de <SessaoProvider>');
  return valor;
}

export function SessaoProvider({ children }: PropsWithChildren) {
  const [sessao, setSessao] = useState<Session | null>(null);
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [carregando, setCarregando] = useState(true);

  const carregarPerfil = useCallback(async (s: Session | null) => {
    if (!s) {
      setPerfil(null);
      return;
    }
    const { data } = await supabase
      .from('usuarios')
      .select('id, nome, email, foto_url, codigo_amigo')
      .eq('id', s.user.id)
      .maybeSingle();
    setPerfil(data);
  }, []);

  useEffect(() => {
    let ativo = true;

    supabase.auth.getSession().then(async ({ data }) => {
      if (!ativo) return;
      setSessao(data.session);
      await carregarPerfil(data.session);
      if (ativo) setCarregando(false);
    });

    const { data: inscricao } = supabase.auth.onAuthStateChange((evento, s) => {
      setSessao(s);
      // Não chamar o Supabase direto dentro deste callback (pode travar o auth)
      if (evento === 'SIGNED_IN' || evento === 'SIGNED_OUT' || evento === 'USER_UPDATED') {
        setTimeout(() => carregarPerfil(s), 0);
      }
    });

    return () => {
      ativo = false;
      inscricao.subscription.unsubscribe();
    };
  }, [carregarPerfil]);

  const recarregarPerfil = useCallback(() => carregarPerfil(sessao), [carregarPerfil, sessao]);

  const sair = useCallback(async () => {
    // Antes do signOut: apagar o aparelho exige a sessão
    await esquecerAparelho().catch((e) => console.warn('Push: falha ao esquecer o aparelho', e));
    await supabase.auth.signOut();
  }, []);

  return (
    <SessaoContext value={{ sessao, perfil, carregando, recarregarPerfil, sair }}>
      {children}
    </SessaoContext>
  );
}
