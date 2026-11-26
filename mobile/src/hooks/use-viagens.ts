import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { mensagemDeErro } from '@/lib/supabase';
import { listarViagens, type Viagem } from '@/lib/viagens';

/** Lista as viagens do usuário e recarrega sempre que a tela volta ao foco. */
export function useViagens() {
  const [viagens, setViagens] = useState<Viagem[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [atualizando, setAtualizando] = useState(false);

  const carregar = useCallback(async () => {
    try {
      setErro(null);
      setViagens(await listarViagens());
    } catch (e) {
      setErro(mensagemDeErro(e));
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      carregar();
    }, [carregar])
  );

  const atualizar = useCallback(async () => {
    setAtualizando(true);
    await carregar();
    setAtualizando(false);
  }, [carregar]);

  return { viagens, erro, atualizando, atualizar };
}
