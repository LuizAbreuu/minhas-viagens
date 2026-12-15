import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { listarRoteiro, type Hospedagem, type Trecho } from '@/lib/roteiro';
import { mensagemDeErro } from '@/lib/supabase';

type Roteiro = { trechos: Trecho[]; hospedagens: Hospedagem[] };

/** Roteiro de uma viagem; recarrega quando a tela volta ao foco. Sem id, não busca nada. */
export function useRoteiro(viagemId: string | undefined) {
  // Guarda de qual viagem é, para não mostrar o roteiro da anterior quando ela muda
  const [dados, setDados] = useState<{ viagemId: string; roteiro: Roteiro } | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    if (!viagemId) return;
    try {
      const roteiro = await listarRoteiro(viagemId);
      setDados({ viagemId, roteiro });
      setErro(null);
    } catch (e) {
      setErro(mensagemDeErro(e));
    }
  }, [viagemId]);

  useFocusEffect(
    useCallback(() => {
      carregar();
    }, [carregar])
  );

  return { roteiro: dados?.viagemId === viagemId ? dados?.roteiro : undefined, erro, recarregar: carregar };
}
