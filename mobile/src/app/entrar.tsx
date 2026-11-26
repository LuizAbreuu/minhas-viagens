/**
 * Entrar ou criar conta com código por e-mail (sem senha).
 * Google e Apple entram depois (precisam de configuração nas contas de desenvolvedor).
 */
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Botao, Campo, MensagemErro } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { mensagemDeErro, supabase } from '@/lib/supabase';
import { useTheme } from '@/hooks/use-theme';

const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Entrar() {
  const t = useTheme();
  const [etapa, setEtapa] = useState<'email' | 'codigo'>('email');
  const [email, setEmail] = useState('');
  const [codigo, setCodigo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function enviarCodigo() {
    setErro(null);
    const e = email.trim().toLowerCase();
    if (!EMAIL_VALIDO.test(e)) {
      setErro('Digite um e-mail válido.');
      return;
    }
    setEnviando(true);
    const { error } = await supabase.auth.signInWithOtp({ email: e, options: { shouldCreateUser: true } });
    setEnviando(false);
    if (error) setErro(mensagemDeErro(error));
    else {
      setEmail(e);
      setCodigo('');
      setEtapa('codigo');
    }
  }

  async function confirmarCodigo() {
    setErro(null);
    setEnviando(true);
    const { error } = await supabase.auth.verifyOtp({ email, token: codigo.trim(), type: 'email' });
    setEnviando(false);
    // Em caso de sucesso, a sessão muda e o layout raiz troca de tela sozinho
    if (error) setErro(mensagemDeErro(error));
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

          {etapa === 'email' ? (
            <View style={styles.form}>
              <ThemedText type="smallBold">Entre ou crie sua conta</ThemedText>
              <Campo
                value={email}
                onChangeText={setEmail}
                placeholder="seu@email.com"
                autoCapitalize="none"
                autoComplete="email"
                autoCorrect={false}
                keyboardType="email-address"
                textContentType="emailAddress"
                returnKeyType="send"
                onSubmitEditing={enviarCodigo}
                accessibilityLabel="E-mail"
              />
              <MensagemErro>{erro}</MensagemErro>
              <Botao titulo="Receber código" onPress={enviarCodigo} carregando={enviando} />
              <ThemedText type="small" themeColor="textSecondary">
                Enviamos um código para o seu e-mail. Não precisa de senha.
              </ThemedText>
            </View>
          ) : (
            <View style={styles.form}>
              <ThemedText type="smallBold">Digite o código enviado para {email}</ThemedText>
              <Campo
                value={codigo}
                onChangeText={(v) => setCodigo(v.replace(/\D/g, ''))}
                placeholder="000000"
                keyboardType="number-pad"
                autoComplete="one-time-code"
                textContentType="oneTimeCode"
                maxLength={8}
                autoFocus
                style={styles.codigo}
                accessibilityLabel="Código recebido por e-mail"
              />
              <MensagemErro>{erro}</MensagemErro>
              <Botao
                titulo="Entrar"
                onPress={confirmarCodigo}
                carregando={enviando}
                disabled={codigo.length < 6}
              />
              <Botao
                titulo="Usar outro e-mail"
                variante="texto"
                onPress={() => {
                  setErro(null);
                  setEtapa('email');
                }}
              />
            </View>
          )}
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
  codigo: { fontSize: 28, letterSpacing: 8, textAlign: 'center' },
});
