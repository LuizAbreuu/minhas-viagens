/** Ícones do app: Material Symbols no Android e na web, SF Symbols no iOS. */
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { StyleSheet, View } from 'react-native';

import { Radius, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { TipoTrecho } from '@/lib/roteiro';

type Nomes = Exclude<SymbolViewProps['name'], string>;
type Material = Nomes['android'];

const nome = (ios: Nomes['ios'], material: Material): Nomes => ({ ios, android: material, web: material });

const ICONES = {
  aviao: nome('airplane', 'flight'),
  onibus: nome('bus', 'directions_bus'),
  carro: nome('car', 'directions_car'),
  trem: nome('tram', 'train'),
  rota: nome('arrow.triangle.swap', 'route'),
  mala: nome('suitcase', 'luggage'),
  local: nome('mappin.and.ellipse', 'location_on'),
  sino: nome('bell', 'notifications'),
  sair: nome('rectangle.portrait.and.arrow.right', 'logout'),
  editar: nome('square.and.pencil', 'edit_square'),
  arquivar: nome('archivebox', 'archive'),
  excluir: nome('trash', 'delete'),
  buscar: nome('magnifyingglass', 'search'),
  salvar: nome('bookmark', 'bookmark'),
  mais: nome('ellipsis', 'more_horiz'),
  avancar: nome('chevron.right', 'chevron_right'),
  esquerda: nome('arrow.left', 'arrow_back'),
  abrir: nome('arrow.up.right', 'arrow_outward'),
  abaixo: nome('chevron.down', 'keyboard_arrow_down'),
} satisfies Record<string, Nomes>;

export type NomeIcone = keyof typeof ICONES;

export const ICONE_TRECHO: Record<TipoTrecho, NomeIcone> = {
  aviao: 'aviao',
  onibus: 'onibus',
  carro: 'carro',
  trem: 'trem',
  outro: 'rota',
};

/** Decorativo: o texto ao lado (ou o rótulo do botão) é quem descreve. */
export function Icone({ nome: n, tamanho = 20, cor }: { nome: NomeIcone; tamanho?: number; cor?: string }) {
  const t = useTheme();
  return (
    <SymbolView
      name={ICONES[n]}
      size={tamanho}
      tintColor={cor ?? t.text}
      style={{ width: tamanho, height: tamanho }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}

/** Ícone dentro do quadradinho colorido das listas. */
export function IconeCaixa({ nome: n, fundo = 'backgroundSelected' }: { nome: NomeIcone; fundo?: ThemeColor }) {
  const t = useTheme();
  return (
    <View style={[styles.caixa, { backgroundColor: t[fundo] }]}>
      <Icone nome={n} tamanho={20} />
    </View>
  );
}

const styles = StyleSheet.create({
  caixa: { width: 38, height: 38, borderRadius: Radius.sm, alignItems: 'center', justifyContent: 'center' },
});
