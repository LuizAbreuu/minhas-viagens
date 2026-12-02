/**
 * Roteiro da viagem: trechos e hospedagens numa linha do tempo por dia
 * (wireframe 4 do docs/telas-e-fluxos). Horários sempre no fuso local de
 * cada ponta; "+1" quando a chegada cai no dia seguinte.
 */
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Cartao } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { diaComSemana, diasEntre, noites, type DataISO } from '@/lib/datas';
import { formatarBRL, formatarInteiro, formatarMoeda } from '@/lib/dinheiro';
import { local } from '@/lib/fuso';
import { TIPOS_TRECHO, rotuloPonta, type Hospedagem, type Trecho, type Valor } from '@/lib/roteiro';

type Evento =
  | { chave: string; dia: DataISO; hora: string; tipo: 'trecho'; trecho: Trecho }
  | { chave: string; dia: DataISO; hora: string; tipo: 'checkin' | 'checkout'; hospedagem: Hospedagem };

function montarEventos(trechos: Trecho[], hospedagens: Hospedagem[]): Evento[] {
  const eventos: Evento[] = [];
  for (const t of trechos) {
    const p = local(t.partida_em, t.origem.fuso_horario);
    eventos.push({ chave: `t${t.id}`, dia: p.data, hora: p.hora, tipo: 'trecho', trecho: t });
  }
  for (const h of hospedagens) {
    // Horários típicos, só para ordenar dentro do dia
    eventos.push({ chave: `i${h.id}`, dia: h.checkin, hora: '14:00', tipo: 'checkin', hospedagem: h });
    eventos.push({ chave: `o${h.id}`, dia: h.checkout, hora: '11:00', tipo: 'checkout', hospedagem: h });
  }
  return eventos.sort((a, b) => (a.dia === b.dia ? a.hora.localeCompare(b.hora) : a.dia.localeCompare(b.dia)));
}

/** "R$ 1.200,00" · "US$ 300,00 (≈ R$ 1.662,90)" · "12.000 milhas + R$ 230,00" */
function rotuloValor(v: Valor, unidade: 'milhas' | 'pontos'): string | null {
  if (v.valor == null) return null;
  let texto = formatarMoeda(v.valor, v.moeda);
  if (v.moeda !== 'BRL' && v.valor_brl != null) texto += ` (≈ ${formatarBRL(v.valor_brl)})`;
  if (v.milhas != null) texto = `${formatarInteiro(v.milhas)} ${unidade} + ${texto}`;
  return texto;
}

type Props = {
  trechos: Trecho[];
  hospedagens: Hospedagem[];
  aoTocarTrecho?: (t: Trecho) => void;
  aoTocarHospedagem?: (h: Hospedagem) => void;
};

export function LinhaDoTempo({ trechos, hospedagens, aoTocarTrecho, aoTocarHospedagem }: Props) {
  const eventos = montarEventos(trechos, hospedagens);
  const dias: { dia: DataISO; eventos: Evento[] }[] = [];
  for (const e of eventos) {
    const ultimo = dias[dias.length - 1];
    if (ultimo?.dia === e.dia) ultimo.eventos.push(e);
    else dias.push({ dia: e.dia, eventos: [e] });
  }

  return (
    <View style={styles.lista}>
      {dias.map((d) => (
        <View key={d.dia} style={styles.dia}>
          <ThemedText type="smallBold" themeColor="textSecondary" style={styles.rotuloDia}>
            {diaComSemana(d.dia)}
          </ThemedText>
          {d.eventos.map((e) =>
            e.tipo === 'trecho' ? (
              <ItemTrecho key={e.chave} trecho={e.trecho} aoTocar={aoTocarTrecho} />
            ) : (
              <ItemHospedagem key={e.chave} hospedagem={e.hospedagem} tipo={e.tipo} aoTocar={aoTocarHospedagem} />
            )
          )}
        </View>
      ))}
    </View>
  );
}

function Tocavel({ aoTocar, rotulo, children }: { aoTocar?: () => void; rotulo: string; children: React.ReactNode }) {
  if (!aoTocar) return <Cartao>{children}</Cartao>;
  return (
    <Pressable
      onPress={aoTocar}
      accessibilityRole="button"
      accessibilityLabel={rotulo}
      accessibilityHint="Abre para editar"
      style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
      <Cartao>{children}</Cartao>
    </Pressable>
  );
}

function Reserva({ codigo }: { codigo: string | null }) {
  if (!codigo) return null;
  return (
    <ThemedText type="small" themeColor="textSecondary">
      Reserva{' '}
      <ThemedText type="smallBold" selectable>
        {codigo}
      </ThemedText>
    </ThemedText>
  );
}

function ItemTrecho({ trecho: t, aoTocar }: { trecho: Trecho; aoTocar?: (t: Trecho) => void }) {
  const tema = useTheme();
  const tipo = TIPOS_TRECHO.find((x) => x.valor === t.tipo)?.rotulo ?? '';
  const de = rotuloPonta(t.origem, t.origem_terminal);
  const para = rotuloPonta(t.destino, t.destino_terminal);
  const partida = local(t.partida_em, t.origem.fuso_horario);
  const chegada = t.chegada_em ? local(t.chegada_em, t.destino.fuso_horario) : null;
  const diasDepois = chegada ? diasEntre(partida.data, chegada.data) : 0;
  const horarios = chegada
    ? `${partida.hora} → ${chegada.hora}${diasDepois > 0 ? ` (+${diasDepois})` : ''}`
    : `sai ${partida.hora}`;
  const empresa = [t.companhia, t.numero].filter(Boolean).join(' ');
  const valor = rotuloValor(t, 'milhas');

  return (
    <Tocavel aoTocar={aoTocar && (() => aoTocar(t))} rotulo={`${tipo} de ${de} para ${para}, ${horarios}`}>
      <ThemedText type="small" style={{ color: tema.accent }}>
        {tipo}
        {empresa ? ` · ${empresa}` : ''}
      </ThemedText>
      <ThemedText type="smallBold" style={{ fontSize: 17 }}>
        {de} → {para}
      </ThemedText>
      <ThemedText>{horarios}</ThemedText>
      {(t.origem_terminal && !t.origem_terminal.codigo) || (t.destino_terminal && !t.destino_terminal.codigo) ? (
        <ThemedText type="small" themeColor="textSecondary">
          {t.origem.nome} → {t.destino.nome}
        </ThemedText>
      ) : null}
      <Reserva codigo={t.codigo_reserva} />
      {valor && (
        <ThemedText type="small" themeColor="textSecondary">
          {valor}
          {t.qtd_pessoas > 1 ? ` · ${t.qtd_pessoas} pessoas` : ''}
        </ThemedText>
      )}
    </Tocavel>
  );
}

function ItemHospedagem({
  hospedagem: h,
  tipo,
  aoTocar,
}: {
  hospedagem: Hospedagem;
  tipo: 'checkin' | 'checkout';
  aoTocar?: (h: Hospedagem) => void;
}) {
  const tema = useTheme();
  const n = noites(h.checkin, h.checkout);
  const valor = rotuloValor(h, 'pontos');

  if (tipo === 'checkout') {
    return (
      <Tocavel aoTocar={aoTocar && (() => aoTocar(h))} rotulo={`Check-out de ${h.nome}`}>
        <ThemedText type="small" themeColor="textSecondary">
          Check-out · <ThemedText type="smallBold">{h.nome}</ThemedText>
        </ThemedText>
      </Tocavel>
    );
  }

  return (
    <Tocavel aoTocar={aoTocar && (() => aoTocar(h))} rotulo={`Check-in em ${h.nome}, ${n} noites`}>
      <ThemedText type="small" style={{ color: tema.accent }}>
        Check-in · {n} {n === 1 ? 'noite' : 'noites'}
      </ThemedText>
      <ThemedText type="smallBold" style={{ fontSize: 17 }}>
        {h.nome}
      </ThemedText>
      {h.endereco ? (
        <ThemedText type="small" themeColor="textSecondary" selectable>
          {h.endereco}
        </ThemedText>
      ) : null}
      <ThemedText type="small" themeColor="textSecondary">
        até {diaComSemana(h.checkout)}
      </ThemedText>
      <Reserva codigo={h.codigo_reserva} />
      {valor && (
        <ThemedText type="small" themeColor="textSecondary">
          {valor}
          {h.milhas == null && n > 0 && h.valor != null ? ` · ${formatarMoeda(h.valor / n, h.moeda)}/noite` : ''}
        </ThemedText>
      )}
    </Tocavel>
  );
}

const styles = StyleSheet.create({
  lista: { gap: Spacing.four },
  dia: { gap: Spacing.two },
  rotuloDia: { textTransform: 'uppercase', letterSpacing: 0.6, fontSize: 12 },
});
