/**
 * Identidade visual do app (Figma "Minhas Viagens · Design do app").
 * O claro segue as variáveis do Figma; o escuro foi derivado delas, porque o
 * design só tem a versão clara. Todas as cores ficam aqui.
 */
import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#142D40',
    textSecondary: '#50616B',
    background: '#FBF9F4',
    backgroundElement: '#FFFFFF',
    backgroundSelected: '#E5EDF1',
    border: '#E5E0D6',
    accent: '#173C56',
    onAccent: '#FFFFFF',
    danger: '#93412D',
    areia: '#F3EDE3',
    pessego: '#F5D9C4',
    ferrugem: '#82432B',
    salvia: '#E6EDE1',
    verde: '#345845',
    azulForte: '#C1D3DB',
  },
  dark: {
    text: '#E9EEF1',
    textSecondary: '#A3B3BD',
    background: '#0B1A25',
    backgroundElement: '#13283A',
    backgroundSelected: '#1D3A50',
    border: '#264153',
    accent: '#C1D3DB',
    onAccent: '#0C2638',
    danger: '#F0A48E',
    areia: '#1A3144',
    pessego: '#5A3627',
    ferrugem: '#F5D9C4',
    salvia: '#264034',
    verde: '#CFE0CB',
    azulForte: '#4F7389',
  },
} as const;

/** Superfícies azul-marinho com texto claro: iguais no claro e no escuro. */
export const Marinho = {
  fundo: '#173C56',
  texto: '#FFFFFF',
  textoSuave: '#B5C6CE',
  /** Capa da viagem: céu claro em cima, escuro embaixo para o texto ser legível */
  capa: 'linear-gradient(180deg, #B5C6CE 0%, #64879C 32%, #173C56 66%, #0C2638 100%)',
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

/**
 * Uma família por peso: no Android, fontWeight não escolhe o arquivo certo de
 * uma fonte carregada pelo app. Use a família daqui em vez de fontWeight.
 */
export const Fonts = {
  titulo: 'InstrumentSerif_400Regular',
  texto: 'DMSans_400Regular',
  forte: 'DMSans_700Bold',
  mono: Platform.select({ ios: 'ui-monospace', default: 'monospace' }),
} as const;

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const Radius = { sm: 10, md: 14, lg: 20, pill: 999 } as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
