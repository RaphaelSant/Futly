import type { MatchListing } from '@futly/supabase';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  SectionList,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { EmptyState, MatchCard } from '@/features/matches/components';
import { useMyOrganizedMatches, useMyRegistrations } from '@/features/matches/hooks';
import { ErrorScreen } from '@/features/matches/ScreenStates';
import { colors } from '@/theme/colors';

interface Section {
  title: string;
  empty: string;
  data: MatchListing[];
}

export default function MyMatchesScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const organized = useMyOrganizedMatches();
  const registrations = useMyRegistrations();
  // Referência fixa de "agora" para separar próximas e anteriores.
  const [now] = useState(() => Date.now());

  const sections = useMemo<Section[]>(() => {
    const isUpcoming = (m: MatchListing) =>
      m.status === 'scheduled' && new Date(m.ends_at).getTime() >= now;
    const playing = (registrations.data ?? []).filter(isUpcoming).reverse();
    const mine = organized.data ?? [];
    const upcoming = mine.filter(isUpcoming).reverse();
    const past = mine.filter((m) => !isUpcoming(m));
    return [
      { title: 'Vou jogar', empty: 'Nenhuma inscrição em partidas futuras.', data: playing },
      { title: 'Organizo', empty: 'Nenhuma partida agendada.', data: upcoming },
      ...(past.length > 0
        ? [{ title: 'Organizei (anteriores e canceladas)', empty: '', data: past }]
        : []),
    ];
  }, [organized.data, registrations.data, now]);

  const refetch = () => {
    void organized.refetch();
    void registrations.refetch();
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Text style={styles.h1}>Minhas partidas</Text>
      <Text style={styles.subtitle}>Onde você vai jogar e o que você organiza.</Text>
      {!session ? (
        <View style={styles.padded}>
          <EmptyState
            title="Entre para ver suas partidas"
            message="Com uma conta grátis você confirma presença e organiza partidas."
          />
          <Button title="Entrar" onPress={() => router.push('/sign-in')} />
        </View>
      ) : organized.isPending || registrations.isPending ? (
        <ActivityIndicator
          style={{ marginTop: 32 }}
          color={colors.primary}
          accessibilityLabel="Carregando"
        />
      ) : organized.isError || registrations.isError ? (
        <ErrorScreen
          message={(organized.error ?? registrations.error)?.message ?? 'Erro ao carregar.'}
          onRetry={refetch}
        />
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(item, index) => `${item.id}-${index}`}
          contentContainerStyle={styles.list}
          stickySectionHeadersEnabled={false}
          ListHeaderComponent={
            <Button title="+ Criar partida" onPress={() => router.push('/partidas/nova')} />
          }
          refreshControl={
            <RefreshControl
              refreshing={organized.isRefetching || registrations.isRefetching}
              onRefresh={refetch}
              tintColor={colors.primary}
            />
          }
          renderSectionHeader={({ section }) => <Text style={styles.h2}>{section.title}</Text>}
          renderSectionFooter={({ section }) =>
            section.data.length === 0 && section.empty ? (
              <Text style={styles.emptyLine}>{section.empty}</Text>
            ) : null
          }
          ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
          renderItem={({ item }) => <MatchCard match={item} />}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  h1: {
    color: colors.textPrimary,
    fontSize: 24,
    fontWeight: '900',
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  h2: {
    color: colors.textPrimary,
    fontSize: 17,
    fontWeight: '800',
    marginTop: 20,
    marginBottom: 10,
  },
  subtitle: { color: colors.textSecondary, fontSize: 14, paddingHorizontal: 20, marginTop: 4 },
  emptyLine: { color: colors.textSecondary, fontSize: 14 },
  padded: { padding: 20, gap: 12 },
  list: { padding: 20, paddingBottom: 40 },
});
