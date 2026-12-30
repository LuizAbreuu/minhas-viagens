/**
 * Campo de busca de cidade com sugestões (Photon). Usado na Nova viagem e
 * nas pontas de um trecho.
 */
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Icone, IconeCaixa } from '@/components/icone';
import { ThemedText } from '@/components/themed-text';
import { Campo, CartaoLista, Linha, MensagemErro } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { buscarCidades, type CidadeSugestao } from '@/lib/cidades';

type Props = {
  aoEscolher: (c: CidadeSugestao) => void;
  textoInicial?: string;
  placeholder?: string;
  autoFocus?: boolean;
  rotuloAcessivel?: string;
};

export function BuscaCidade({
  aoEscolher,
  textoInicial = '',
  placeholder = 'Digite a cidade',
  autoFocus,
  rotuloAcessivel = 'Cidade',
}: Props) {
  const t = useTheme();
  const [texto, setTexto] = useState(textoInicial);
  const [encontrados, setEncontrados] = useState<CidadeSugestao[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const controle = useRef<AbortController | null>(null);

  const textoValido = texto.trim().length >= 2;
  const resultados = textoValido ? encontrados : [];

  // Busca com espera de 300 ms entre teclas; cancela a busca anterior
  useEffect(() => {
    const q = texto.trim();
    if (q.length < 2) return;
    const timer = setTimeout(async () => {
      controle.current?.abort();
      const c = new AbortController();
      controle.current = c;
      setBuscando(true);
      setErro(null);
      try {
        setEncontrados(await buscarCidades(q, c.signal));
      } catch (e) {
        if ((e as Error).name !== 'AbortError') setErro('Não foi possível buscar cidades agora.');
      } finally {
        if (controle.current === c) setBuscando(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [texto]);

  useEffect(() => () => controle.current?.abort(), []);

  return (
    <View style={styles.caixa}>
      <View>
        <Campo
          value={texto}
          onChangeText={setTexto}
          placeholder={placeholder}
          autoFocus={autoFocus}
          autoCorrect={false}
          returnKeyType="search"
          accessibilityLabel={rotuloAcessivel}
          style={{ paddingLeft: 44 }}
        />
        <View style={styles.lupa} pointerEvents="none">
          <Icone nome="buscar" />
        </View>
        {buscando && <ActivityIndicator style={styles.spinner} color={t.accent} />}
      </View>
      <MensagemErro>{erro}</MensagemErro>

      <View style={styles.caixa}>
        {resultados.length > 0 && (
          <>
            <ThemedText type="sobrelinha" themeColor="textSecondary">
              Destinos encontrados
            </ThemedText>
            <CartaoLista>
              {resultados.map((c) => (
                <Linha
                  key={c.placeIdExterno}
                  inicio={<IconeCaixa nome="local" />}
                  titulo={c.nome}
                  detalhe={[c.estado, c.pais].filter(Boolean).join(', ')}
                  onPress={() => aoEscolher(c)}
                />
              ))}
            </CartaoLista>
          </>
        )}
        {!buscando && textoValido && resultados.length === 0 && !erro && (
          <ThemedText themeColor="textSecondary">
            Nenhuma cidade encontrada. Tente o nome completo, sem apelidos.
          </ThemedText>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  caixa: { gap: Spacing.two },
  lupa: { position: 'absolute', left: 14, top: 0, bottom: 0, justifyContent: 'center' },
  spinner: { position: 'absolute', right: Spacing.three, top: 15 },
});
