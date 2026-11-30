import { Stack } from 'expo-router';
import { colors } from '@/theme/colors';

export default function AppLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.textPrimary,
        headerTitleStyle: { fontWeight: '800' },
        headerBackButtonDisplayMode: 'minimal',
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="partidas/[id]" options={{ title: 'Partida' }} />
      <Stack.Screen name="convite/[token]" options={{ title: 'Convite' }} />
    </Stack>
  );
}
