import { Link } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Cartao } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { rotuloCidade } from '@/lib/cidades';
import { contagem, intervalo, situacao } from '@/lib/datas';
import type { Viagem } from '@/lib/viagens';

export function CartaoViagem({ viagem, destaque = false }: { viagem: Viagem; destaque?: boolean }) {
  const t = useTheme();
  const s = situacao(viagem.data_ida, viagem.data_volta);
  const pessoas = viagem.participantes.length;

  return (
    <Link href={{ pathname: '/viagem/[id]', params: { id: viagem.id } }} asChild>
      <Pressable accessibilityRole="link" style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
        <Cartao style={destaque && styles.destaque}>
          {destaque && (
            <ThemedText type="smallBold" themeColor="textSecondary" style={styles.rotulo}>
              {s === 'em_andamento' ? 'Em viagem' : 'Próxima viagem'}
            </ThemedText>
          )}
          <View style={styles.linha}>
            <View style={styles.flex}>
              <ThemedText type={destaque ? 'subtitle' : 'smallBold'} style={!destaque && { fontSize: 17 }} numberOfLines={1}>
                {viagem.cidade.nome}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                {intervalo(viagem.data_ida, viagem.data_volta)} · {pessoas} {pessoas === 1 ? 'pessoa' : 'pessoas'}
              </ThemedText>
            </View>
            {!destaque && s !== 'passada' && (
              <View style={[styles.chip, { backgroundColor: t.backgroundSelected }]}>
                <ThemedText type="smallBold" style={{ color: t.accent }}>
                  {contagem(viagem.data_ida, viagem.data_volta)}
                </ThemedText>
              </View>
            )}
          </View>
          {destaque && (
            <ThemedText type="subtitle" style={{ color: t.accent }}>
              {contagem(viagem.data_ida, viagem.data_volta)}
            </ThemedText>
          )}
          {destaque && viagem.nome !== viagem.cidade.nome && (
            <ThemedText type="small" themeColor="textSecondary">
              {viagem.nome} · {rotuloCidade(viagem.cidade)}
            </ThemedText>
          )}
        </Cartao>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  destaque: { padding: Spacing.four, gap: Spacing.two },
  rotulo: { textTransform: 'uppercase', letterSpacing: 0.6, fontSize: 12 },
  linha: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  flex: { flex: 1, minWidth: 0 },
  chip: { borderRadius: Radius.pill, paddingHorizontal: Spacing.two + 2, paddingVertical: Spacing.one },
});
