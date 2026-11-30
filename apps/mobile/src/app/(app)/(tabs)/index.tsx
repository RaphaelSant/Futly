import { getMyProfile, type Profile } from '@futly/supabase';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Alert, Button, Logo } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { supabase } from '@/lib/supabase';
import { colors } from '@/theme/colors';

export default function HomeScreen() {
  const router = useRouter();
  const { session, signOut } = useAuth();
  const userId = session?.user.id;
  const [profile, setProfile] = useState<Profile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    setError(null);
    try {
      setProfile(await getMyProfile(supabase, userId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar o perfil.');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <Logo />
        {loading ? (
          <ActivityIndicator color={colors.primary} accessibilityLabel="Carregando perfil" />
        ) : error ? (
          <>
            <Alert tone="error">{error}</Alert>
            <Button title="Tentar novamente" variant="secondary" onPress={() => void load()} />
          </>
        ) : profile ? (
          <View style={styles.card}>
            <Text style={styles.kicker}>BEM-VINDO</Text>
            <Text style={styles.title}>E aí, {profile.display_name.split(' ')[0]}!</Text>
            <Text style={styles.muted}>@{profile.username}</Text>
            <Text style={[styles.muted, { marginTop: 12 }]}>
              Encontre partidas perto de você. Presença e estatísticas chegam nas próximas etapas.
            </Text>
          </View>
        ) : null}
        <Button title="Explorar partidas" onPress={() => router.push('/explorar')} />
        <Button title="Sair" variant="secondary" onPress={() => void signOut()} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { flex: 1, justifyContent: 'center', padding: 24, gap: 20 },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 20,
    padding: 20,
  },
  kicker: { color: colors.primary, fontWeight: '700', letterSpacing: 2, fontSize: 12 },
  title: { color: colors.textPrimary, fontSize: 28, fontWeight: '900', marginTop: 4 },
  muted: { color: colors.textSecondary },
});
