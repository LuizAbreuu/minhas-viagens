/**
 * Tema PROVISÓRIO. A identidade visual do app ainda não foi definida
 * (PRD v0.3, seção 11). Todas as cores ficam aqui para trocar num lugar só.
 */
import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#18202C',
    textSecondary: '#586374',
    background: '#F3F5F8',
    backgroundElement: '#FFFFFF',
    backgroundSelected: '#E3ECFA',
    border: '#D6DCE5',
    accent: '#1E5BB8',
    onAccent: '#FFFFFF',
    danger: '#B42318',
  },
  dark: {
    text: '#E4E9F0',
    textSecondary: '#9AA5B5',
    background: '#0E131A',
    backgroundElement: '#161D26',
    backgroundSelected: '#1A2A44',
    border: '#2A3340',
    accent: '#86ADF2',
    onAccent: '#0E131A',
    danger: '#F97066',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: { sans: 'system-ui', serif: 'ui-serif', rounded: 'ui-rounded', mono: 'ui-monospace' },
  default: { sans: 'normal', serif: 'serif', rounded: 'normal', mono: 'monospace' },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const Radius = { sm: 8, md: 12, lg: 16, pill: 999 } as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
