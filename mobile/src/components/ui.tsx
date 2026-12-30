/** Componentes básicos da identidade visual. Cores e fontes: constants/theme.ts. */
import { Children, Fragment, type ReactNode } from 'react';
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

import { Icone } from '@/components/icone';
import { ThemedText } from '@/components/themed-text';
import { BottomTabInset, Fonts, Radius, Spacing, type ThemeColor } from '@/constants/theme';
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
  const fundo = { primario: t.accent, secundario: t.backgroundElement, texto: 'transparent' }[variante];
  const cor = variante === 'primario' ? t.onAccent : t.text;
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
        <ThemedText type="smallBold" style={{ color: cor, textAlign: 'center' }}>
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
    <ThemedText type="smallBold" style={styles.rotulo}>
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

/** Título de seção com um detalhe opcional à direita ("3 amigos"). */
export function TituloSecao({ children, detalhe }: { children: string; detalhe?: ReactNode }) {
  return (
    <View style={styles.tituloSecao}>
      <ThemedText type="secao" style={styles.flex} accessibilityRole="header">
        {children}
      </ThemedText>
      {typeof detalhe === 'string' ? (
        <ThemedText type="small" style={{ fontFamily: Fonts.forte }}>
          {detalhe}
        </ThemedText>
      ) : (
        detalhe
      )}
    </View>
  );
}

/** Cabeçalho das telas principais: título editorial e uma linha de apoio. */
export function Cabecalho({ titulo, apoio }: { titulo: string; apoio?: string }) {
  return (
    <View style={{ gap: Spacing.one }}>
      <ThemedText type="subtitle" accessibilityRole="header">
        {titulo}
      </ThemedText>
      {apoio ? <ThemedText themeColor="textSecondary">{apoio}</ThemedText> : null}
    </View>
  );
}

const CORES_AVATAR = [
  ['pessego', 'ferrugem'],
  ['salvia', 'verde'],
  ['backgroundSelected', 'text'],
] as const satisfies readonly (readonly [ThemeColor, ThemeColor])[];

/** Iniciais num círculo; a cor é sempre a mesma para o mesmo nome. */
export function Avatar({ nome, tamanho = 38 }: { nome: string; tamanho?: number }) {
  const t = useTheme();
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  const iniciais = [partes[0], partes.length > 1 ? partes[partes.length - 1] : undefined]
    .map((p) => (p ? Array.from(p)[0] : ''))
    .join('')
    .toUpperCase();
  const soma = Array.from(nome).reduce((n, c) => n + (c.codePointAt(0) ?? 0), 0);
  const [fundo, cor] = CORES_AVATAR[soma % CORES_AVATAR.length];
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.avatar, { width: tamanho, height: tamanho, backgroundColor: t[fundo] }]}>
      <ThemedText
        type="smallBold"
        allowFontScaling={false}
        style={{ color: t[cor], fontSize: tamanho * 0.35, lineHeight: tamanho * 0.45 }}>
        {iniciais || '?'}
      </ThemedText>
    </View>
  );
}

/** Pílula informativa ("Faltam 24 dias", papel do participante). */
export function Pilula({ children, tom = 'azul' }: { children: string; tom?: 'azul' | 'pessego' }) {
  const t = useTheme();
  return (
    <View style={[styles.pilula, { backgroundColor: tom === 'pessego' ? t.pessego : t.backgroundSelected }]}>
      <ThemedText
        type="small"
        style={{ fontFamily: Fonts.forte, color: tom === 'pessego' ? t.ferrugem : t.text }}>
        {children}
      </ThemedText>
    </View>
  );
}

/** Cartão com linhas separadas por um fio. */
export function CartaoLista({ children }: { children: ReactNode }) {
  const t = useTheme();
  return (
    <Cartao style={styles.cartaoLista}>
      {Children.toArray(children).map((filho, i) => (
        <Fragment key={i}>
          {i > 0 && <View style={[styles.fio, { backgroundColor: t.border }]} />}
          {filho}
        </Fragment>
      ))}
    </Cartao>
  );
}

type LinhaProps = Omit<PressableProps, 'children' | 'style'> & {
  inicio?: ReactNode;
  titulo: string;
  detalhe?: string | null;
  /** Linhas a mais abaixo do detalhe */
  children?: ReactNode;
  /** No lugar da seta */
  fim?: ReactNode;
};

/** Linha de lista: ícone ou avatar, título, detalhe e seta quando é tocável. */
export function Linha({ inicio, titulo, detalhe, children, fim, disabled, ...rest }: LinhaProps) {
  const tocavel = !!rest.onPress;
  return (
    <Pressable
      accessibilityRole={tocavel ? 'button' : undefined}
      disabled={!tocavel || disabled}
      style={({ pressed }) => [styles.linha, { opacity: disabled ? 0.5 : pressed ? 0.6 : 1 }]}
      {...rest}>
      {inicio}
      <View style={styles.linhaTexto}>
        <ThemedText type="smallBold">{titulo}</ThemedText>
        {detalhe ? (
          <ThemedText type="small" themeColor="textSecondary">
            {detalhe}
          </ThemedText>
        ) : null}
        {children}
      </View>
      {fim}
      {fim === undefined && tocavel && <Icone nome="avancar" />}
    </Pressable>
  );
}

/** Segmentos tipo "Roteiro | Gastos | Dicas | Sobre". `separados`: uma pílula para cada. */
export function Segmentos<T extends string>({
  opcoes,
  valor,
  aoMudar,
  separados = false,
}: {
  opcoes: { valor: T; rotulo: string }[];
  valor: T;
  aoMudar: (v: T) => void;
  separados?: boolean;
}) {
  const t = useTheme();
  return (
    <View
      style={separados ? styles.separados : [styles.segmentos, { backgroundColor: t.areia }]}
      accessibilityRole="tablist">
      {opcoes.map((o) => {
        const ativo = o.valor === valor;
        return (
          <Pressable
            key={o.valor}
            accessibilityRole="tab"
            accessibilityState={{ selected: ativo }}
            onPress={() => aoMudar(o.valor)}
            style={[
              separados ? styles.separado : styles.segmento,
              separados && { backgroundColor: t.areia },
              ativo && { backgroundColor: t.accent },
            ]}>
            <ThemedText
              type="smallBold"
              numberOfLines={1}
              style={styles.textoPilula}
              themeColor={ativo ? 'onAccent' : 'textSecondary'}>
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
              { backgroundColor: ativo ? t.accent : t.areia },
              pressed && { opacity: 0.7 },
            ]}>
            <ThemedText type="smallBold" style={styles.textoPilula} themeColor={ativo ? 'onAccent' : 'textSecondary'}>
              {o.rotulo}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

/** − n + (quantidade de pessoas). */
export function Contador({
  valor,
  aoMudar,
  min = 1,
  max = 99,
  rotulo,
}: {
  valor: number;
  aoMudar: (n: number) => void;
  min?: number;
  max?: number;
  rotulo: string;
}) {
  const t = useTheme();
  return (
    <View style={[styles.contador, { backgroundColor: t.areia }]} accessibilityLabel={`${rotulo}: ${valor}`}>
      <Pressable
        onPress={() => aoMudar(Math.max(min, valor - 1))}
        accessibilityRole="button"
        accessibilityLabel={`Diminuir ${rotulo}`}
        hitSlop={8}
        style={styles.botaoContador}>
        <ThemedText type="smallBold" style={{ fontSize: 18, lineHeight: 22 }}>
          −
        </ThemedText>
      </Pressable>
      <ThemedText type="smallBold" style={{ fontSize: 17, minWidth: 24, textAlign: 'center' }}>
        {valor}
      </ThemedText>
      <Pressable
        onPress={() => aoMudar(Math.min(max, valor + 1))}
        accessibilityRole="button"
        accessibilityLabel={`Aumentar ${rotulo}`}
        hitSlop={8}
        style={styles.botaoContador}>
        <ThemedText type="smallBold" style={{ fontSize: 18, lineHeight: 22 }}>
          +
        </ThemedText>
      </Pressable>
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
  flex: { flex: 1 },
  tela: {
    flexGrow: 1,
    paddingHorizontal: Spacing.four - 2,
    paddingTop: Spacing.three,
    gap: Spacing.three,
    paddingBottom: Spacing.five,
  },
  cartao: { borderWidth: 1, borderRadius: Radius.lg, padding: Spacing.three, gap: Spacing.one },
  cartaoLista: { paddingVertical: Spacing.one, gap: 0 },
  fio: { height: 1 },
  linha: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two + 4, minHeight: 62, paddingVertical: Spacing.two + 2 },
  linhaTexto: { flex: 1, minWidth: 0, gap: 2 },
  tituloSecao: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  avatar: { borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center' },
  pilula: { alignSelf: 'center', borderRadius: Radius.pill, paddingHorizontal: 12, paddingVertical: 6 },
  botao: {
    minHeight: 48,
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
    fontFamily: Fonts.texto,
    fontSize: 15,
  },
  rotulo: { fontSize: 13 },
  textoPilula: { fontSize: 13 },
  segmentos: { flexDirection: 'row', borderRadius: Radius.md, padding: 4, gap: 2 },
  segmento: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 36, borderRadius: Radius.pill },
  separados: { flexDirection: 'row', gap: Spacing.two - 2 },
  separado: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: Radius.pill,
  },
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  contador: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one, borderRadius: Radius.md },
  botaoContador: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chip: {
    minHeight: 36,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
