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
import { EmptyState, MatchCard } from '@/features/matches/components';
import { useMyOrganizedMatches } from '@/features/matches/hooks';
import { ErrorScreen } from '@/features/matches/ScreenStates';
import { colors } from '@/theme/colors';

export default function MyMatchesScreen() {
  const query = useMyOrganizedMatches();
  // Referência fixa de "agora" para separar próximas e anteriores.
  const [now] = useState(() => Date.now());

  const sections = useMemo(() => {
    const all = query.data ?? [];
    const upcoming = all
      .filter((m) => m.status === 'scheduled' && new Date(m.ends_at).getTime() >= now)
      .reverse();
    const past = all.filter((m) => !upcoming.includes(m));
    return [
      { title: 'Próximas', data: upcoming },
      ...(past.length > 0 ? [{ title: 'Anteriores e canceladas', data: past }] : []),
    ];
  }, [query.data, now]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Text style={styles.h1}>Minhas partidas</Text>
      <Text style={styles.subtitle}>Partidas que você organiza. Crie novas pelo FUTLY na web.</Text>
      {query.isPending ? (
        <ActivityIndicator
          style={{ marginTop: 32 }}
          color={colors.primary}
          accessibilityLabel="Carregando"
        />
      ) : query.isError ? (
        <ErrorScreen message={query.error.message} onRetry={() => void query.refetch()} />
      ) : query.data.length === 0 ? (
        <View style={styles.padded}>
          <EmptyState
            title="Você ainda não organizou partidas"
            message="Crie sua primeira partida pelo FUTLY na web; ela aparece aqui na hora."
          />
        </View>
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          stickySectionHeadersEnabled={false}
          refreshControl={
            <RefreshControl
              refreshing={query.isRefetching}
              onRefresh={() => void query.refetch()}
              tintColor={colors.primary}
            />
          }
          renderSectionHeader={({ section }) => <Text style={styles.h2}>{section.title}</Text>}
          renderSectionFooter={({ section }) =>
            section.data.length === 0 ? (
              <Text style={styles.subtitle}>Nenhuma partida agendada.</Text>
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
    marginTop: 16,
    marginBottom: 10,
  },
  subtitle: { color: colors.textSecondary, fontSize: 14, paddingHorizontal: 20, marginTop: 4 },
  padded: { padding: 20 },
  list: { padding: 20, paddingBottom: 40 },
});
