/**
 * Calendário de intervalo (ida → volta). Primeiro toque escolhe a ida, o
 * segundo a volta; tocar antes da ida recomeça. Datas passadas são permitidas
 * (para registrar viagens antigas e montar o histórico).
 */
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { DIAS_SEMANA_CURTOS, MESES_LONGOS, deISO, hojeISO, paraISO, type DataISO } from '@/lib/datas';

type Props = {
  ida: DataISO | null;
  volta: DataISO | null;
  aoMudar: (ida: DataISO | null, volta: DataISO | null) => void;
};

export function CalendarioIntervalo({ ida, volta, aoMudar }: Props) {
  const t = useTheme();
  const base = ida ? deISO(ida) : new Date();
  const [mes, setMes] = useState({ ano: base.getFullYear(), mes: base.getMonth() });
  const hoje = hojeISO();

  function tocar(dia: DataISO) {
    if (!ida || volta || dia < ida) aoMudar(dia, null);
    else aoMudar(ida, dia);
  }

  function mudarMes(delta: number) {
    const d = new Date(mes.ano, mes.mes + delta, 1);
    setMes({ ano: d.getFullYear(), mes: d.getMonth() });
  }

  const primeiro = new Date(mes.ano, mes.mes, 1);
  const diasNoMes = new Date(mes.ano, mes.mes + 1, 0).getDate();
  const celulas: (DataISO | null)[] = [
    ...Array<null>(primeiro.getDay()).fill(null),
    ...Array.from({ length: diasNoMes }, (_, i) => paraISO(new Date(mes.ano, mes.mes, i + 1))),
  ];
  while (celulas.length % 7) celulas.push(null);

  return (
    <View style={styles.caixa}>
      <View style={styles.cabecalho}>
        <Pressable onPress={() => mudarMes(-1)} accessibilityLabel="Mês anterior" hitSlop={12} style={styles.seta}>
          <ThemedText type="smallBold" style={{ color: t.accent, fontSize: 20 }}>‹</ThemedText>
        </Pressable>
        <ThemedText type="smallBold" style={{ fontSize: 16 }}>
          {MESES_LONGOS[mes.mes]} {mes.ano}
        </ThemedText>
        <Pressable onPress={() => mudarMes(1)} accessibilityLabel="Próximo mês" hitSlop={12} style={styles.seta}>
          <ThemedText type="smallBold" style={{ color: t.accent, fontSize: 20 }}>›</ThemedText>
        </Pressable>
      </View>

      <View style={styles.semana}>
        {DIAS_SEMANA_CURTOS.map((d, i) => (
          <ThemedText key={i} type="small" themeColor="textSecondary" style={styles.celulaTexto}>
            {d}
          </ThemedText>
        ))}
      </View>

      <View style={styles.grade}>
        {celulas.map((dia, i) => {
          if (!dia) return <View key={i} style={styles.celula} />;
          const ehPonta = dia === ida || dia === volta;
          const noMeio = !!ida && !!volta && dia > ida && dia < volta;
          const numero = Number(dia.slice(8));
          return (
            <Pressable
              key={i}
              onPress={() => tocar(dia)}
              accessibilityRole="button"
              accessibilityState={{ selected: ehPonta || noMeio }}
              accessibilityLabel={`${numero} de ${MESES_LONGOS[mes.mes]}`}
              style={[
                styles.celula,
                noMeio && { backgroundColor: t.backgroundSelected },
                dia === ida && volta && { backgroundColor: t.backgroundSelected, borderTopLeftRadius: Radius.pill, borderBottomLeftRadius: Radius.pill },
                dia === volta && { backgroundColor: t.backgroundSelected, borderTopRightRadius: Radius.pill, borderBottomRightRadius: Radius.pill },
              ]}>
              <View style={[styles.bolinha, ehPonta && { backgroundColor: t.accent }]}>
                <ThemedText
                  type={dia === hoje || ehPonta ? 'smallBold' : 'small'}
                  style={[
                    { fontSize: 15 },
                    ehPonta ? { color: t.onAccent } : dia === hoje ? { color: t.accent } : null,
                  ]}>
                  {numero}
                </ThemedText>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  caixa: { gap: Spacing.two },
  cabecalho: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  seta: { paddingHorizontal: Spacing.three, paddingVertical: Spacing.one },
  semana: { flexDirection: 'row' },
  grade: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 4 },
  celula: { width: `${100 / 7}%`, height: 44, alignItems: 'center', justifyContent: 'center' },
  celulaTexto: { width: `${100 / 7}%`, textAlign: 'center' },
  bolinha: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
