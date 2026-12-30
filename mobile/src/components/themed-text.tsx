import { StyleSheet, Text, type TextProps } from 'react-native';

import { Fonts, ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ThemedTextProps = TextProps & {
  /** subtitle = título editorial (Instrument Serif); secao = título de seção */
  type?: 'default' | 'small' | 'smallBold' | 'subtitle' | 'secao' | 'sobrelinha';
  themeColor?: ThemeColor;
};

export function ThemedText({ style, type = 'default', themeColor, ...rest }: ThemedTextProps) {
  const theme = useTheme();

  return <Text style={[{ color: theme[themeColor ?? 'text'] }, styles[type], style]} {...rest} />;
}

const styles = StyleSheet.create({
  default: { fontFamily: Fonts.texto, fontSize: 15, lineHeight: 20 },
  small: { fontFamily: Fonts.texto, fontSize: 12, lineHeight: 16 },
  smallBold: { fontFamily: Fonts.forte, fontSize: 14, lineHeight: 18 },
  subtitle: { fontFamily: Fonts.titulo, fontSize: 42, lineHeight: 44 },
  secao: { fontFamily: Fonts.forte, fontSize: 18, lineHeight: 24 },
  sobrelinha: {
    fontFamily: Fonts.forte,
    fontSize: 10,
    lineHeight: 14,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
});
