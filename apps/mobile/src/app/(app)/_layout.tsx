import { Stack } from 'expo-router';
import { useAuth } from '@/features/auth/AuthProvider';
import { colors } from '@/theme/colors';

export default function AppLayout() {
  const { session } = useAuth();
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
      {/* Públicas: partidas públicas e convites abrem sem login (decisão do roadmap). */}
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="partidas/[id]" options={{ title: 'Partida' }} />
      <Stack.Screen name="convite/[token]" options={{ title: 'Convite' }} />
      {/* Guards só controlam a navegação; a autorização real é o RLS no banco. */}
      <Stack.Protected guard={Boolean(session)}>
        <Stack.Screen name="partidas/nova" options={{ title: 'Criar partida' }} />
        <Stack.Screen name="partidas/editar/[id]" options={{ title: 'Editar partida' }} />
      </Stack.Protected>
    </Stack>
  );
}
