import { NativeTabs } from 'expo-router/native-tabs';
import { useColorScheme } from 'react-native';

import { Colors, Fonts } from '@/constants/theme';

export default function Abas() {
  const esquema = useColorScheme();
  const c = Colors[esquema === 'dark' ? 'dark' : 'light'];

  return (
    <NativeTabs
      backgroundColor={c.backgroundElement}
      indicatorColor={c.backgroundSelected}
      labelStyle={{
        default: { fontFamily: Fonts.texto, color: c.text },
        selected: { fontFamily: Fonts.forte, color: c.text },
      }}
      iconColor={{ default: c.text, selected: c.text }}
      rippleColor={c.backgroundSelected}
      tintColor={c.accent}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Início</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} md="home" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="viagens">
        <NativeTabs.Trigger.Label>Viagens</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'suitcase', selected: 'suitcase.fill' }} md="luggage" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="amigos">
        <NativeTabs.Trigger.Label>Amigos</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'person.2', selected: 'person.2.fill' }} md="group" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="perfil">
        <NativeTabs.Trigger.Label>Perfil</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'person', selected: 'person.fill' }} md="person" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
