/**
 * Tela Início: hospedagem de hoje (durante a viagem) e próximos embarques,
 * check-ins e check-outs. Tocar num item abre a viagem.
 */
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Cartao, Rotulo } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { diaRelativo, hospedagemDeHoje, proximosCompromissos, type Compromisso } from '@/lib/compromissos';
import { TIPOS_TRECHO, rotuloPonta, type Hospedagem, type Trecho } from '@/lib/roteiro';

type Props = {
  trechos: Trecho[];
  hospedagens: Hospedagem[];
  emViagem: boolean;
  aoTocar: () => void;
};

export function ProximosCompromissos({ trechos, hospedagens, emViagem, aoTocar }: Props) {
  const atual = emViagem ? hospedagemDeHoje(hospedagens) : null;
  const proximos = proximosCompromissos(trechos, hospedagens, atual);

  return (
    <>
      {atual && (
        <View style={styles.secao}>
          <Rotulo>Hospedagem de hoje</Rotulo>
          <Item rotulo={`Hospedagem de hoje: ${atual.nome}`} aoTocar={aoTocar}>
            <ThemedText type="smallBold" style={styles.titulo}>
              {atual.nome}
            </ThemedText>
            {atual.endereco ? (
              <ThemedText type="small" themeColor="textSecondary" selectable>
                {atual.endereco}
              </ThemedText>
            ) : null}
            <ThemedText type="small" themeColor="textSecondary">
              Check-out {diaRelativo(atual.checkout)}
            </ThemedText>
            <Reserva codigo={atual.codigo_reserva} />
          </Item>
        </View>
      )}

      {proximos.length > 0 && (
        <View style={styles.secao}>
          <Rotulo>Próximos compromissos</Rotulo>
          {proximos.map((c) => (
            <ItemCompromisso key={c.chave} compromisso={c} aoTocar={aoTocar} />
          ))}
        </View>
      )}
    </>
  );
}

function ItemCompromisso({ compromisso: c, aoTocar }: { compromisso: Compromisso; aoTocar: () => void }) {
  const t = useTheme();
  const quando = diaRelativo(c.dia) + (c.hora ? ` às ${c.hora}` : '');
  let tipo: string;
  let titulo: string;
  let codigo: string | null;

  if (c.tipo === 'trecho') {
    const tr = c.trecho;
    const empresa = [tr.companhia, tr.numero].filter(Boolean).join(' ');
    tipo = [TIPOS_TRECHO.find((x) => x.valor === tr.tipo)?.rotulo, empresa].filter(Boolean).join(' · ');
    titulo = `${rotuloPonta(tr.origem, tr.origem_terminal)} → ${rotuloPonta(tr.destino, tr.destino_terminal)}`;
    codigo = tr.codigo_reserva;
  } else {
    tipo = c.tipo === 'checkin' ? 'Check-in' : 'Check-out';
    titulo = c.hospedagem.nome;
    codigo = c.tipo === 'checkin' ? c.hospedagem.codigo_reserva : null;
  }

  return (
    <Item rotulo={`${tipo}, ${titulo}, ${quando}`} aoTocar={aoTocar}>
      <ThemedText type="small" style={{ color: t.accent }}>
        {tipo}
      </ThemedText>
      <ThemedText type="smallBold" style={styles.titulo}>
        {titulo}
      </ThemedText>
      <ThemedText>{quando}</ThemedText>
      <Reserva codigo={codigo} />
    </Item>
  );
}

function Item({ rotulo, aoTocar, children }: { rotulo: string; aoTocar: () => void; children: React.ReactNode }) {
  return (
    <Pressable
      onPress={aoTocar}
      accessibilityRole="button"
      accessibilityLabel={rotulo}
      accessibilityHint="Abre a viagem"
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

const styles = StyleSheet.create({
  secao: { gap: Spacing.two },
  titulo: { fontSize: 17 },
});
