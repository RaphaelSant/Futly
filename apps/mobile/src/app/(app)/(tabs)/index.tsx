import { useRouter } from 'expo-router';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Alert, Button, Logo } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { useMyProfile } from '@/features/matches/hooks';
import { PlanStatusCard } from '@/features/matches/PlanStatusCard';
import { PlayerStatsCard } from '@/features/matches/PlayerStatsCard';
import { colors } from '@/theme/colors';

export default function HomeScreen() {
  const router = useRouter();
  const { session, signOut } = useAuth();
  const profile = useMyProfile();

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <Logo />
        {!session ? (
          <View style={styles.card}>
            <Text style={styles.kicker}>BEM-VINDO</Text>
            <Text style={styles.title}>Bora jogar?</Text>
            <Text style={styles.muted}>
              Veja as partidas públicas de Rondônia sem precisar de conta. Para criar partidas e, em
              breve, confirmar presença, entre ou crie sua conta grátis.
            </Text>
          </View>
        ) : profile.isPending ? (
          <ActivityIndicator color={colors.primary} accessibilityLabel="Carregando perfil" />
        ) : profile.isError ? (
          <>
            <Alert tone="error">{profile.error.message}</Alert>
            <Button
              title="Tentar novamente"
              variant="secondary"
              onPress={() => void profile.refetch()}
            />
          </>
        ) : (
          <View style={styles.card}>
            <Text style={styles.kicker}>BEM-VINDO</Text>
            <Text style={styles.title}>E aí, {profile.data.display_name.split(' ')[0]}!</Text>
            <Text style={styles.muted}>@{profile.data.username}</Text>
            <Text style={[styles.muted, { marginTop: 12 }]}>
              Encontre partidas perto de você, confirme presença ou organize a sua.
            </Text>
          </View>
        )}

        {session && <PlayerStatsCard userId={session.user.id} />}
        {session && <PlanStatusCard />}

        <Button title="Explorar partidas" onPress={() => router.push('/explorar')} />
        {session ? (
          <>
            <Button
              title="Criar partida"
              variant="secondary"
              onPress={() => router.push('/partidas/nova')}
            />
            <Button title="Sair" variant="secondary" onPress={() => void signOut()} />
          </>
        ) : (
          <>
            <Button title="Entrar" variant="secondary" onPress={() => router.push('/sign-in')} />
            <Button
              title="Criar conta grátis"
              variant="secondary"
              onPress={() => router.push('/sign-up')}
            />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { flexGrow: 1, justifyContent: 'center', padding: 24, gap: 16 },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 20,
    padding: 20,
  },
  kicker: { color: colors.primary, fontWeight: '700', letterSpacing: 2, fontSize: 12 },
  title: { color: colors.textPrimary, fontSize: 28, fontWeight: '900', marginTop: 4 },
  muted: { color: colors.textSecondary, lineHeight: 20 },
});
