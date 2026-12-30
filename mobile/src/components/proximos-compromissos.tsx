/**
 * Tela Início: hospedagem de hoje (durante a viagem) e próximos embarques,
 * check-ins e check-outs. Tocar num item abre a viagem.
 */
import { Pressable, StyleSheet, View } from 'react-native';

import { ICONE_TRECHO, IconeCaixa } from '@/components/icone';
import { ThemedText } from '@/components/themed-text';
import { CartaoLista, Linha, TituloSecao } from '@/components/ui';
import { Fonts, Spacing } from '@/constants/theme';
import { diaRelativo, hospedagemDeHoje, proximosCompromissos, type Compromisso } from '@/lib/compromissos';
import { rotuloPonta, tituloTrecho, type Hospedagem, type Trecho } from '@/lib/roteiro';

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
          <TituloSecao>Hospedagem de hoje</TituloSecao>
          <CartaoLista>
            <Linha
              inicio={<IconeCaixa nome="local" fundo="pessego" />}
              titulo={atual.nome}
              detalhe={[atual.endereco, `Check-out ${diaRelativo(atual.checkout)}`].filter(Boolean).join('\n')}
              accessibilityHint="Abre a viagem"
              onPress={aoTocar}>
              <Reserva codigo={atual.codigo_reserva} />
            </Linha>
          </CartaoLista>
        </View>
      )}

      {proximos.length > 0 && (
        <View style={styles.secao}>
          <TituloSecao
            detalhe={
              <Pressable onPress={aoTocar} accessibilityRole="button" hitSlop={14}>
                <ThemedText type="small" style={{ fontFamily: Fonts.forte }}>
                  Ver roteiro
                </ThemedText>
              </Pressable>
            }>
            Próximos compromissos
          </TituloSecao>
          <CartaoLista>
            {proximos.map((c) => (
              <ItemCompromisso key={c.chave} compromisso={c} aoTocar={aoTocar} />
            ))}
          </CartaoLista>
        </View>
      )}
    </>
  );
}

function ItemCompromisso({ compromisso: c, aoTocar }: { compromisso: Compromisso; aoTocar: () => void }) {
  const quando = [diaRelativo(c.dia), c.hora];

  if (c.tipo === 'trecho') {
    const tr = c.trecho;
    const empresa = [tr.companhia, tr.numero].filter(Boolean).join(' ');
    return (
      <Linha
        inicio={<IconeCaixa nome={ICONE_TRECHO[tr.tipo]} />}
        titulo={tituloTrecho(tr)}
        detalhe={[
          ...quando,
          `${rotuloPonta(tr.origem, tr.origem_terminal)} → ${rotuloPonta(tr.destino, tr.destino_terminal)}`,
          empresa,
        ]
          .filter(Boolean)
          .join(' · ')}
        accessibilityHint="Abre a viagem"
        onPress={aoTocar}>
        <Reserva codigo={tr.codigo_reserva} />
      </Linha>
    );
  }

  const entrada = c.tipo === 'checkin';
  return (
    <Linha
      inicio={<IconeCaixa nome="local" fundo="pessego" />}
      titulo={entrada ? 'Check-in na hospedagem' : 'Check-out da hospedagem'}
      detalhe={[...quando, c.hospedagem.nome].filter(Boolean).join(' · ')}
      accessibilityHint="Abre a viagem"
      onPress={aoTocar}>
      <Reserva codigo={entrada ? c.hospedagem.codigo_reserva : null} />
    </Linha>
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

const styles = StyleSheet.create({
  secao: { gap: Spacing.two },
});
