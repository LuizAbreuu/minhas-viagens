/**
 * Entrar ou criar conta com e-mail e senha.
 * A confirmação de e-mail fica desligada no Supabase (o projeto não tem SMTP),
 * então criar a conta já entra no app. Google e Apple entram depois.
 */
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Botao, Campo, MensagemErro, Segmentos } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { mensagemDeErro, supabase } from '@/lib/supabase';
import { useTheme } from '@/hooks/use-theme';

const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SENHA_MINIMA = 8;

type Modo = 'entrar' | 'criar';

export default function Entrar() {
  const t = useTheme();
  const [modo, setModo] = useState<Modo>('entrar');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [verSenha, setVerSenha] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  async function enviar() {
    setErro(null);
    setAviso(null);
    const e = email.trim().toLowerCase();
    if (!EMAIL_VALIDO.test(e)) return setErro('Digite um e-mail válido.');
    if (modo === 'criar' && senha.length < SENHA_MINIMA) {
      return setErro(`A senha precisa ter pelo menos ${SENHA_MINIMA} caracteres.`);
    }
    if (!senha) return setErro('Digite sua senha.');

    setEnviando(true);
    // Em caso de sucesso, a sessão muda e o layout raiz troca de tela sozinho
    if (modo === 'entrar') {
      const { error } = await supabase.auth.signInWithPassword({ email: e, password: senha });
      setEnviando(false);
      if (error) setErro(mensagemDeErro(error));
      return;
    }

    const { data, error } = await supabase.auth.signUp({ email: e, password: senha });
    setEnviando(false);
    if (error) return setErro(mensagemDeErro(error));

    if (data.user && data.user.identities?.length === 0) {
      setModo('entrar');
      setErro('Já existe uma conta com este e-mail. Entre com sua senha.');

      return;
    }
    // Sem sessão = o projeto ainda exige confirmação de e-mail
    if (!data.session) {
      setAviso(
        'Conta criada, mas o Supabase está pedindo confirmação por e-mail. Desligue "Confirm email" em Authentication → Sign In / Providers → Email e entre com sua senha.'
      );
      setModo('entrar');
    }
  }

  function mudarModo(m: Modo) {
    setModo(m);
    setErro(null);
    setAviso(null);
  }

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: t.background }]}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.conteudo}>
          <View style={styles.topo}>
            <ThemedText type="subtitle">Minhas Viagens</ThemedText>
            <ThemedText themeColor="textSecondary">
              Suas viagens, gastos e as dicas dos seus amigos num lugar só.
            </ThemedText>
          </View>

          <View style={styles.form}>
            <Segmentos
              opcoes={[
                { valor: 'entrar', rotulo: 'Entrar' },
                { valor: 'criar', rotulo: 'Criar conta' },
              ]}
              valor={modo}
              aoMudar={mudarModo}
            />
            <Campo
              value={email}
              onChangeText={setEmail}
              placeholder="seu@email.com"
              autoCapitalize="none"
              autoComplete="email"
              autoCorrect={false}
              keyboardType="email-address"
              textContentType={modo === 'criar' ? 'username' : 'emailAddress'}
              returnKeyType="next"
              accessibilityLabel="E-mail"
            />
            <View>
              <Campo
                value={senha}
                onChangeText={setSenha}
                placeholder={modo === 'criar' ? `Senha (mínimo ${SENHA_MINIMA} caracteres)` : 'Senha'}
                secureTextEntry={!verSenha}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete={modo === 'criar' ? 'new-password' : 'current-password'}
                textContentType={modo === 'criar' ? 'newPassword' : 'password'}
                returnKeyType="go"
                onSubmitEditing={enviar}
                style={{ paddingRight: 76 }}
                accessibilityLabel="Senha"
              />
              <Botao
                titulo={verSenha ? 'Ocultar' : 'Mostrar'}
                variante="texto"
                onPress={() => setVerSenha((v) => !v)}
                style={styles.mostrar}
                accessibilityLabel={verSenha ? 'Ocultar senha' : 'Mostrar senha'}
              />
            </View>
            <MensagemErro>{erro}</MensagemErro>
            {aviso ? (
              <ThemedText type="small" themeColor="textSecondary">
                {aviso}
              </ThemedText>
            ) : null}
            <Botao titulo={modo === 'entrar' ? 'Entrar' : 'Criar conta'} onPress={enviar} carregando={enviando} />
            {modo === 'entrar' && (
              <ThemedText type="small" themeColor="textSecondary">
                Primeira vez? Toque em Criar conta.
              </ThemedText>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  conteudo: { flex: 1, padding: Spacing.four, justifyContent: 'center', gap: Spacing.five },
  topo: { gap: Spacing.two },
  form: { gap: Spacing.three },
  mostrar: { position: 'absolute', right: 0, top: 5 },
});
