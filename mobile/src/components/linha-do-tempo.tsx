/**
 * Roteiro da viagem: trechos e hospedagens numa linha do tempo por dia
 * (wireframe 4 do docs/telas-e-fluxos). Horários sempre no fuso local de
 * cada ponta; "+1" quando a chegada cai no dia seguinte.
 */
import { Pressable, StyleSheet, View } from 'react-native';

import { ICONE_TRECHO, Icone, IconeCaixa, type NomeIcone } from '@/components/icone';
import { ThemedText } from '@/components/themed-text';
import { Cartao, TituloSecao } from '@/components/ui';
import { Fonts, Radius, Spacing, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { diaComSemana, diasEntre, noites, type DataISO } from '@/lib/datas';
import { formatarBRL, formatarInteiro, formatarMoeda } from '@/lib/dinheiro';
import { local } from '@/lib/fuso';
import { TIPOS_TRECHO, rotuloPonta, tituloTrecho, type Hospedagem, type Trecho, type Valor } from '@/lib/roteiro';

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
  const t = useTheme();
  const eventos = montarEventos(trechos, hospedagens);
  const dias: { dia: DataISO; eventos: Evento[] }[] = [];
  for (const e of eventos) {
    const ultimo = dias[dias.length - 1];
    if (ultimo?.dia === e.dia) ultimo.eventos.push(e);
    else dias.push({ dia: e.dia, eventos: [e] });
  }

  return (
    <View style={styles.lista}>
      <View>
        <TituloSecao>Linha do tempo</TituloSecao>
        <ThemedText type="small" themeColor="textSecondary">
          Horários locais de cada cidade.
        </ThemedText>
      </View>
      {dias.map((d) => (
        <View key={d.dia} style={styles.dia}>
          <View style={styles.rotuloDia}>
            <View style={[styles.ponto, { backgroundColor: t.accent }]} />
            <ThemedText type="sobrelinha">{diaComSemana(d.dia)}</ThemedText>
          </View>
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
  if (!aoTocar) return <Cartao style={styles.cartao}>{children}</Cartao>;
  return (
    <Pressable
      onPress={aoTocar}
      accessibilityRole="button"
      accessibilityLabel={rotulo}
      accessibilityHint="Abre para editar"
      style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
      <Cartao style={styles.cartao}>{children}</Cartao>
    </Pressable>
  );
}

function Topo({
  icone,
  fundo,
  titulo,
  detalhes,
  seta,
}: {
  icone: NomeIcone;
  fundo?: ThemeColor;
  titulo: string;
  detalhes: (string | null | false)[];
  seta: boolean;
}) {
  return (
    <View style={styles.topo}>
      <IconeCaixa nome={icone} fundo={fundo} />
      <View style={styles.flex}>
        <ThemedText type="smallBold">{titulo}</ThemedText>
        {detalhes.filter(Boolean).map((d) => (
          <ThemedText key={String(d)} type="small" themeColor="textSecondary">
            {d}
          </ThemedText>
        ))}
      </View>
      {seta && <Icone nome="avancar" />}
    </View>
  );
}

function Reserva({ codigo }: { codigo: string | null }) {
  if (!codigo) return null;
  return (
    <ThemedText type="small" themeColor="textSecondary">
      Reserva{' '}
      <ThemedText type="small" selectable style={{ fontFamily: Fonts.forte }}>
        {codigo}
      </ThemedText>
    </ThemedText>
  );
}

/** "10 h" · "1 h 25" · "45 min" */
function duracao(partida: string, chegada: string): string | null {
  const min = Math.round((new Date(chegada).getTime() - new Date(partida).getTime()) / 60_000);
  if (!(min > 0)) return null;
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, '0')}`;
}

/** "GRU · São Paulo"; sem código de terminal, só o nome */
function ponta(cidade: Trecho['origem'], terminal: Trecho['origem_terminal']): string {
  const r = rotuloPonta(cidade, terminal);
  return r === cidade.nome ? r : `${r} · ${cidade.nome}`;
}

function ItemTrecho({ trecho: t, aoTocar }: { trecho: Trecho; aoTocar?: (t: Trecho) => void }) {
  const tema = useTheme();
  const tipo = TIPOS_TRECHO.find((x) => x.valor === t.tipo)?.rotulo ?? '';
  const de = ponta(t.origem, t.origem_terminal);
  const para = ponta(t.destino, t.destino_terminal);
  const partida = local(t.partida_em, t.origem.fuso_horario);
  const chegada = t.chegada_em ? local(t.chegada_em, t.destino.fuso_horario) : null;
  const diasDepois = chegada ? diasEntre(partida.data, chegada.data) : 0;
  const empresa = [t.companhia, t.numero].filter(Boolean).join(' ');
  const valor = rotuloValor(t, 'milhas');
  const tempo = t.chegada_em ? duracao(t.partida_em, t.chegada_em) : null;

  return (
    <Tocavel
      aoTocar={aoTocar && (() => aoTocar(t))}
      rotulo={`${tipo} de ${de} para ${para}, sai ${partida.hora}${chegada ? `, chega ${chegada.hora}` : ''}`}>
      <Topo
        icone={ICONE_TRECHO[t.tipo]}
        titulo={tituloTrecho(t)}
        detalhes={[empresa, !chegada && `Sai ${partida.hora} · ${de} → ${para}`]}
        seta={!!aoTocar}
      />
      {chegada && (
        <View style={[styles.horarios, { borderColor: tema.border }]}>
          <View style={styles.flex}>
            <ThemedText style={styles.hora}>{partida.hora}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {de}
            </ThemedText>
          </View>
          <View style={[styles.duracao, { borderColor: tema.azulForte }]}>
            {tempo && (
              <ThemedText type="sobrelinha" themeColor="textSecondary">
                {tempo}
              </ThemedText>
            )}
          </View>
          <View style={[styles.flex, { alignItems: 'flex-end' }]}>
            <ThemedText style={styles.hora}>
              {chegada.hora}
              {diasDepois > 0 ? <ThemedText type="small"> +{diasDepois}</ThemedText> : null}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary" style={{ textAlign: 'right' }}>
              {para}
            </ThemedText>
          </View>
        </View>
      )}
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
  const n = noites(h.checkin, h.checkout);
  const valor = rotuloValor(h, 'pontos');

  if (tipo === 'checkout') {
    return (
      <Tocavel aoTocar={aoTocar && (() => aoTocar(h))} rotulo={`Check-out de ${h.nome}`}>
        <Topo icone="local" fundo="areia" titulo={h.nome} detalhes={['Check-out']} seta={!!aoTocar} />
      </Tocavel>
    );
  }

  return (
    <Tocavel aoTocar={aoTocar && (() => aoTocar(h))} rotulo={`Check-in em ${h.nome}, ${n} noites`}>
      <Topo
        icone="local"
        fundo="pessego"
        titulo={h.nome}
        detalhes={[
          `Check-in · ${n} ${n === 1 ? 'noite' : 'noites'} · até ${diaComSemana(h.checkout)}`,
          h.endereco,
        ]}
        seta={!!aoTocar}
      />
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
  flex: { flex: 1, minWidth: 0, gap: 2 },
  lista: { gap: Spacing.three },
  dia: { gap: Spacing.two },
  rotuloDia: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  ponto: { width: 7, height: 7, borderRadius: Radius.pill },
  cartao: { gap: Spacing.two },
  topo: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two + 4 },
  horarios: { flexDirection: 'row', gap: Spacing.two, borderTopWidth: 1, paddingTop: Spacing.two + 4, marginTop: Spacing.one },
  hora: { fontFamily: Fonts.forte, fontSize: 22, lineHeight: 28 },
  duracao: { width: 72, height: 28, borderBottomWidth: 1, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 3 },
});
