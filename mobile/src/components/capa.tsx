/**
 * Capa da viagem: superfície com o título em branco. O design usa uma foto da
 * cidade; o app ainda não guarda fotos, então o fundo é um céu em degradê.
 */
import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Marinho, Radius, Spacing } from '@/constants/theme';

export function Capa({
  altura,
  topo,
  children,
  style,
}: {
  altura: number;
  /** Selos no alto, alinhados à direita */
  topo?: ReactNode;
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.capa, { minHeight: altura }, style]}>
      <View style={styles.sol} />
      <View style={styles.topo}>{topo}</View>
      <View style={styles.base}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  capa: {
    borderRadius: Radius.lg,
    overflow: 'hidden',
    padding: Spacing.three,
    justifyContent: 'space-between',
    gap: Spacing.three,
    backgroundColor: Marinho.fundo,
    backgroundImage: Marinho.capa,
  },
  sol: {
    position: 'absolute',
    top: 24,
    left: '45%',
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F5D9C4',
  },
  topo: { flexDirection: 'row', justifyContent: 'flex-end', gap: Spacing.two },
  base: { gap: Spacing.one },
});
