import { useState } from 'react';

import { ThemedText } from '@/components/themed-text';
import { Botao, Campo, MensagemErro, Rotulo, Tela } from '@/components/ui';
import { useSessao } from '@/ctx/sessao';
import { mensagemDeErro, supabase } from '@/lib/supabase';

export default function CompletarPerfil() {
  const { sessao, recarregarPerfil } = useSessao();
  const [nome, setNome] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function salvar() {
    const n = nome.trim();
    if (n.length < 2) {
      setErro('Digite seu nome.');
      return;
    }
    setSalvando(true);
    setErro(null);
    const { error } = await supabase.from('usuarios').update({ nome: n }).eq('id', sessao!.user.id);
    if (error) {
      setSalvando(false);
      setErro(mensagemDeErro(error));
      return;
    }
    await recarregarPerfil(); // o layout libera as abas quando o nome existe
  }

  return (
    <Tela>
      <ThemedText type="subtitle">Como podemos te chamar?</ThemedText>
      <ThemedText themeColor="textSecondary">
        Seu nome aparece para quem viaja com você.
      </ThemedText>
      <Rotulo>Nome</Rotulo>
      <Campo
        value={nome}
        onChangeText={setNome}
        placeholder="Seu nome"
        autoComplete="name"
        textContentType="name"
        autoFocus
        returnKeyType="done"
        onSubmitEditing={salvar}
        accessibilityLabel="Nome"
      />
      <MensagemErro>{erro}</MensagemErro>
      <Botao titulo="Continuar" onPress={salvar} carregando={salvando} />
    </Tela>
  );
}
