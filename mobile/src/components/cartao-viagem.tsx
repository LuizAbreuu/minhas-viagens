import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Capa } from '@/components/capa';
import { Icone, IconeCaixa } from '@/components/icone';
import { ThemedText } from '@/components/themed-text';
import { Cartao, Linha, Pilula } from '@/components/ui';
import { Marinho, Radius, Spacing } from '@/constants/theme';
import { capitalizar, contagem, intervalo, rotuloNoites, situacao } from '@/lib/datas';
import type { Viagem } from '@/lib/viagens';

type Props = {
  viagem: Viagem;
  /** destaque: capa grande da Início · capa: cartão com capa · linha: compacto */
  variante?: 'destaque' | 'capa' | 'linha';
  /** Texto antes do nome na linha ("Depois · Porto") */
  prefixo?: string;
};

export function CartaoViagem({ viagem, variante = 'linha', prefixo }: Props) {
  const router = useRouter();
  const s = situacao(viagem.data_ida, viagem.data_volta);
  const n = viagem.participantes.length;
  const pessoas = `${n} ${n === 1 ? 'pessoa' : 'pessoas'}`;
  const datas = intervalo(viagem.data_ida, viagem.data_volta);
  const falta = capitalizar(contagem(viagem.data_ida, viagem.data_volta));
  const abrir = () => router.push({ pathname: '/viagem/[id]', params: { id: viagem.id } });

  if (variante === 'linha') {
    return (
      <Cartao style={styles.linha}>
        <Linha
          inicio={<IconeCaixa nome="mala" fundo="areia" />}
          titulo={prefixo ? `${prefixo} · ${viagem.nome}` : viagem.nome}
          detalhe={`${datas} · ${pessoas}`}
          accessibilityRole="link"
          onPress={abrir}
        />
      </Cartao>
    );
  }

  const selo = s === 'passada' ? null : <Pilula tom="pessego">{falta}</Pilula>;

  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${viagem.nome}, ${viagem.cidade.nome}, ${datas}, ${falta}`}
      onPress={abrir}
      style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
      {variante === 'destaque' ? (
        <Capa
          altura={290}
          topo={
            <>
              <View style={styles.selo}>
                <ThemedText type="sobrelinha" style={{ color: Marinho.fundo }}>
                  {s === 'em_andamento' ? 'Em viagem' : 'Próxima viagem'}
                </ThemedText>
              </View>
              {selo}
            </>
          }>
          <ThemedText type="sobrelinha" style={styles.branco}>
            {viagem.cidade.pais}
          </ThemedText>
          <ThemedText type="subtitle" numberOfLines={2} style={styles.cidade}>
            {viagem.cidade.nome}
          </ThemedText>
          <ThemedText style={styles.dados}>
            {datas} · {rotuloNoites(viagem.data_ida, viagem.data_volta)} · {pessoas}
          </ThemedText>
          <View style={styles.ver}>
            <ThemedText type="smallBold" style={styles.branco}>
              Ver viagem
            </ThemedText>
            <Icone nome="abrir" cor={Marinho.texto} />
          </View>
        </Capa>
      ) : (
        <Cartao style={styles.comCapa}>
          <Capa altura={122} style={styles.capa} topo={selo} />
          <View style={styles.rodape}>
            <View style={styles.flex}>
              <ThemedText type="secao" numberOfLines={2}>
                {viagem.nome}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {datas} · {pessoas}
              </ThemedText>
            </View>
            <Icone nome="avancar" />
          </View>
        </Cartao>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0, gap: 2 },
  linha: { paddingVertical: Spacing.one },
  selo: {
    marginRight: 'auto',
    justifyContent: 'center',
    backgroundColor: Marinho.texto,
    borderRadius: Radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  branco: { color: Marinho.texto },
  cidade: { color: Marinho.texto, fontSize: 56, lineHeight: 58 },
  dados: { color: Marinho.texto, fontSize: 13, lineHeight: 18 },
  ver: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: Spacing.one },
  comCapa: { padding: 0, overflow: 'hidden', gap: 0 },
  capa: { borderRadius: 0 },
  rodape: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, padding: Spacing.three },
});
