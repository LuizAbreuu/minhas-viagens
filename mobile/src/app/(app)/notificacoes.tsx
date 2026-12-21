/**
 * Perfil → Notificações: permissão do celular e uma chave por tipo de aviso.
 */
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, StyleSheet, Switch, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Botao, Carregando, Cartao, MensagemErro, Rotulo, Tela } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useSessao } from '@/ctx/sessao';
import { useTheme } from '@/hooks/use-theme';
import {
  TIPOS_AVISO,
  ativarNotificacoes,
  lerPermissao,
  listarAvisosDesligados,
  registrarAparelho,
  salvarAviso,
  type Permissao,
  type TipoAviso,
} from '@/lib/notificacoes';
import { mensagemDeErro } from '@/lib/supabase';

const TEXTO: Record<Permissao, string> = {
  permitida: 'Os avisos estão ativos neste celular.',
  perguntar: 'Os avisos ainda não estão ativos neste celular.',
  bloqueada: 'Os avisos estão bloqueados. Libere nas configurações do celular.',
  indisponivel: 'O Expo Go não recebe avisos. Eles funcionam no app instalado.',
};

export default function TelaNotificacoes() {
  const t = useTheme();
  const { sessao } = useSessao();
  const [permissao, setPermissao] = useState<Permissao | null>(null);
  const [desligados, setDesligados] = useState<Set<TipoAviso> | null>(null);
  const [ativando, setAtivando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      Promise.all([lerPermissao(), listarAvisosDesligados()])
        .then(([p, d]) => {
          setPermissao(p);
          setDesligados(d);
        })
        .catch((e) => setErro(mensagemDeErro(e)));
    }, [])
  );

  // Voltou das configurações do celular: pode ter liberado os avisos lá
  useEffect(() => {
    const inscricao = AppState.addEventListener('change', (estado) => {
      if (estado !== 'active') return;
      lerPermissao()
        .then((p) => {
          setPermissao(p);
          return registrarAparelho();
        })
        .catch((e) => setErro(mensagemDeErro(e)));
    });
    return () => inscricao.remove();
  }, []);

  async function ativar() {
    setErro(null);
    setAtivando(true);
    try {
      setPermissao(await ativarNotificacoes());
    } catch (e) {
      setErro(mensagemDeErro(e));
    } finally {
      setAtivando(false);
    }
  }

  function marcar(tipo: TipoAviso, ativo: boolean) {
    setDesligados((atual) => {
      const novo = new Set(atual);
      if (ativo) novo.delete(tipo);
      else novo.add(tipo);
      return novo;
    });
  }

  async function mudar(tipo: TipoAviso, ativo: boolean) {
    if (!sessao) return;
    setErro(null);
    marcar(tipo, ativo);
    try {
      await salvarAviso(sessao.user.id, tipo, ativo);
    } catch (e) {
      marcar(tipo, !ativo); // não salvou: volta a chave
      setErro(mensagemDeErro(e));
    }
  }

  if (!erro && (!permissao || !desligados)) return <Carregando />;

  return (
    <Tela>
      {permissao && (
        <Cartao style={styles.permissao}>
          <ThemedText>{TEXTO[permissao]}</ThemedText>
          {permissao === 'perguntar' && <Botao titulo="Ativar" onPress={ativar} carregando={ativando} />}
          {permissao === 'bloqueada' && (
            <Botao titulo="Abrir configurações" variante="secundario" onPress={() => Linking.openSettings()} />
          )}
        </Cartao>
      )}

      <MensagemErro>{erro}</MensagemErro>

      {desligados && (
        <>
          <Rotulo>Avisos das minhas viagens</Rotulo>
          <Cartao>
            {TIPOS_AVISO.map((a) => (
              <View key={a.valor} style={styles.linha}>
                <View style={styles.texto}>
                  <ThemedText>{a.rotulo}</ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    {a.detalhe}
                  </ThemedText>
                </View>
                <Switch
                  value={!desligados.has(a.valor)}
                  onValueChange={(v) => mudar(a.valor, v)}
                  trackColor={{ true: t.accent, false: t.border }}
                  accessibilityLabel={a.rotulo}
                />
              </View>
            ))}
          </Cartao>
          <ThemedText type="small" themeColor="textSecondary">
            As chaves valem para todos os seus celulares.
          </ThemedText>
        </>
      )}
    </Tela>
  );
}

const styles = StyleSheet.create({
  permissao: { gap: Spacing.two },
  linha: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, paddingVertical: Spacing.two },
  texto: { flex: 1 },
});
