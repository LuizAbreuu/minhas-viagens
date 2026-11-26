/**
 * Componentes básicos. Visual neutro e provisório: quando a identidade visual
 * for definida, a troca acontece aqui e em constants/theme.ts.
 */
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type PressableProps,
  type ScrollViewProps,
  type TextInputProps,
  type ViewProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { BottomTabInset, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Tela rolável com o fundo do tema e respeito ao header/abas (iOS). */
export function Tela({ style, contentContainerStyle, children, ...rest }: ScrollViewProps) {
  const t = useTheme();
  return (
    <ScrollView
      style={[{ flex: 1, backgroundColor: t.background }, style]}
      contentContainerStyle={[styles.tela, contentContainerStyle]}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      {...rest}>
      {children}
    </ScrollView>
  );
}

/** Tela de aba: sem header, então o próprio conteúdo desvia da barra de status. */
export function TelaAba({ contentContainerStyle, ...rest }: ScrollViewProps) {
  const insets = useSafeAreaInsets();
  return (
    <Tela
      contentInsetAdjustmentBehavior="never"
      contentContainerStyle={[
        { paddingTop: insets.top + Spacing.three, paddingBottom: BottomTabInset + Spacing.five },
        contentContainerStyle,
      ]}
      {...rest}
    />
  );
}

export function Cartao({ style, ...rest }: ViewProps) {
  const t = useTheme();
  return (
    <View
      style={[styles.cartao, { backgroundColor: t.backgroundElement, borderColor: t.border }, style]}
      {...rest}
    />
  );
}

type BotaoProps = Omit<PressableProps, 'children'> & {
  titulo: string;
  variante?: 'primario' | 'secundario' | 'texto';
  carregando?: boolean;
};

export function Botao({ titulo, variante = 'primario', carregando, disabled, style, ...rest }: BotaoProps) {
  const t = useTheme();
  const inativo = disabled || carregando;
  const fundo = variante === 'primario' ? t.accent : 'transparent';
  const cor = variante === 'primario' ? t.onAccent : t.accent;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inativo, busy: !!carregando }}
      disabled={inativo}
      style={(estado) => [
        styles.botao,
        { backgroundColor: fundo, opacity: inativo ? 0.5 : estado.pressed ? 0.8 : 1 },
        variante === 'secundario' && { borderWidth: 1, borderColor: t.border },
        variante === 'texto' && styles.botaoTexto,
        typeof style === 'function' ? style(estado) : style,
      ]}
      {...rest}>
      {carregando ? (
        <ActivityIndicator color={cor} />
      ) : (
        <ThemedText type="smallBold" style={{ color: cor, fontSize: 16 }}>
          {titulo}
        </ThemedText>
      )}
    </Pressable>
  );
}

export function Campo({ style, ...rest }: TextInputProps) {
  const t = useTheme();
  return (
    <TextInput
      placeholderTextColor={t.textSecondary}
      style={[
        styles.campo,
        { color: t.text, backgroundColor: t.backgroundElement, borderColor: t.border },
        style,
      ]}
      {...rest}
    />
  );
}

export function Rotulo({ children }: { children: string }) {
  return (
    <ThemedText type="smallBold" themeColor="textSecondary" style={styles.rotulo}>
      {children}
    </ThemedText>
  );
}

export function MensagemErro({ children }: { children: string | null }) {
  const t = useTheme();
  if (!children) return null;
  return (
    <ThemedText type="small" style={{ color: t.danger }} accessibilityLiveRegion="polite">
      {children}
    </ThemedText>
  );
}

/** Segmentos tipo "Próximas | Em andamento | Passadas". */
export function Segmentos<T extends string>({
  opcoes,
  valor,
  aoMudar,
}: {
  opcoes: { valor: T; rotulo: string }[];
  valor: T;
  aoMudar: (v: T) => void;
}) {
  const t = useTheme();
  return (
    <View style={[styles.segmentos, { backgroundColor: t.backgroundSelected }]} accessibilityRole="tablist">
      {opcoes.map((o) => {
        const ativo = o.valor === valor;
        return (
          <Pressable
            key={o.valor}
            accessibilityRole="tab"
            accessibilityState={{ selected: ativo }}
            onPress={() => aoMudar(o.valor)}
            style={[styles.segmento, ativo && { backgroundColor: t.backgroundElement }]}>
            <ThemedText type={ativo ? 'smallBold' : 'small'} themeColor={ativo ? 'text' : 'textSecondary'}>
              {o.rotulo}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Opções em "pílulas" que quebram linha (tipo de transporte, atalhos de data). */
export function Chips<T extends string>({
  opcoes,
  valor,
  aoMudar,
}: {
  opcoes: { valor: T; rotulo: string }[];
  valor: T | null;
  aoMudar: (v: T) => void;
}) {
  const t = useTheme();
  return (
    <View style={styles.chips} accessibilityRole="radiogroup">
      {opcoes.map((o) => {
        const ativo = o.valor === valor;
        return (
          <Pressable
            key={o.valor}
            accessibilityRole="radio"
            accessibilityState={{ checked: ativo }}
            onPress={() => aoMudar(o.valor)}
            style={({ pressed }) => [
              styles.chip,
              { borderColor: ativo ? t.accent : t.border, backgroundColor: ativo ? t.backgroundSelected : t.backgroundElement },
              pressed && { opacity: 0.7 },
            ]}>
            <ThemedText type={ativo ? 'smallBold' : 'small'} style={ativo ? { color: t.accent } : null}>
              {o.rotulo}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Carregando() {
  const t = useTheme();
  return (
    <View style={[styles.centro, { backgroundColor: t.background }]}>
      <ActivityIndicator color={t.accent} />
    </View>
  );
}

const styles = StyleSheet.create({
  tela: { padding: Spacing.three, gap: Spacing.three, paddingBottom: Spacing.six },
  cartao: { borderWidth: StyleSheet.hairlineWidth, borderRadius: Radius.md, padding: Spacing.three, gap: Spacing.one },
  botao: {
    minHeight: 50,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
  },
  botaoTexto: { minHeight: 40 },
  campo: {
    minHeight: 50,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.three,
    fontSize: 17,
  },
  rotulo: { textTransform: 'uppercase', letterSpacing: 0.6, fontSize: 12 },
  segmentos: { flexDirection: 'row', borderRadius: Radius.sm, padding: 2, gap: 2 },
  segmento: { flex: 1, alignItems: 'center', paddingVertical: Spacing.two, borderRadius: Radius.sm - 2 },
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  chip: {
    minHeight: 40,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
