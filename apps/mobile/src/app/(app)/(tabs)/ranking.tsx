import {
  MATCH_MODALITIES,
  MATCH_MODALITY_LABELS,
  MIN_MATCHES_FOR_WIN_RATE,
  RANKING_METRICS,
  RANKING_METRIC_LABELS,
  formatWinRate,
  type MatchModality,
  type RankingMetric,
} from '@futly/shared';
import type { RankingFilters } from '@futly/supabase';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/features/auth/AuthProvider';
import { Chip, EmptyState } from '@/features/matches/components';
import { CityPickerModal } from '@/features/matches/formControls';
import { useCities, useRankings } from '@/features/matches/hooks';
import { ErrorScreen } from '@/features/matches/ScreenStates';
import { colors } from '@/theme/colors';

export default function RankingScreen() {
  const { session } = useAuth();
  const cities = useCities();
  const [metric, setMetric] = useState<RankingMetric>('goals');
  const [cityId, setCityId] = useState<string | null>(null);
  const [cityOpen, setCityOpen] = useState(false);
  const [modality, setModality] = useState<MatchModality | null>(null);

  const filters = useMemo<RankingFilters>(
    () => ({
      cityId: cityId ?? undefined,
      modality: modality ?? undefined,
      minMatches: MIN_MATCHES_FOR_WIN_RATE,
    }),
    [cityId, modality],
  );
  const rankings = useRankings(metric, filters);
  const cityName = cities.data?.find((c) => c.id === cityId)?.name;
  const format = (value: number) =>
    metric === 'win_rate' ? formatWinRate(value) : value.toLocaleString('pt-BR');

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Text style={styles.h1}>Ranking</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0 }}
        contentContainerStyle={styles.chips}
      >
        {RANKING_METRICS.map((value) => (
          <Chip
            key={value}
            label={RANKING_METRIC_LABELS[value]}
            selected={metric === value}
            onPress={() => setMetric(value)}
          />
        ))}
      </ScrollView>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0 }}
        contentContainerStyle={styles.chips}
      >
        <Chip
          label={cityName ? `${cityName} ▾` : 'Todas as cidades ▾'}
          selected={Boolean(cityId)}
          onPress={() => setCityOpen(true)}
        />
        {MATCH_MODALITIES.map((value) => (
          <Chip
            key={value}
            label={MATCH_MODALITY_LABELS[value]}
            selected={modality === value}
            onPress={() => setModality(modality === value ? null : value)}
          />
        ))}
      </ScrollView>
      {metric === 'win_rate' && (
        <Text style={styles.note}>
          Pontos ganhos ÷ pontos possíveis (vitória 3, empate 1). Mínimo de{' '}
          {MIN_MATCHES_FOR_WIN_RATE} partidas com placar.
        </Text>
      )}

      {rankings.isPending ? (
        <ActivityIndicator
          style={{ marginTop: 32 }}
          color={colors.primary}
          accessibilityLabel="Carregando ranking"
        />
      ) : rankings.isError ? (
        <ErrorScreen message={rankings.error.message} onRetry={() => void rankings.refetch()} />
      ) : (
        <FlatList
          data={rankings.data}
          keyExtractor={(item) => item.user_id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={rankings.isRefetching}
              onRefresh={() => void rankings.refetch()}
              tintColor={colors.primary}
            />
          }
          ListEmptyComponent={
            <EmptyState
              title="Ninguém no ranking ainda"
              message="O ranking aparece quando houver partidas públicas encerradas com súmula."
            />
          }
          renderItem={({ item, index }) => {
            const me = item.user_id === session?.user.id;
            return (
              <View style={[styles.row, me && styles.rowMe]}>
                <Text style={[styles.position, index < 3 && { color: colors.primary }]}>
                  {index + 1}º
                </Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.name} numberOfLines={1}>
                    {item.display_name}
                    {me ? ' (você)' : ''}
                  </Text>
                  <Text style={styles.small}>
                    {item.matches_played} {item.matches_played === 1 ? 'partida' : 'partidas'}
                  </Text>
                </View>
                <Text style={styles.value}>{format(item.value)}</Text>
              </View>
            );
          }}
        />
      )}

      <CityPickerModal
        visible={cityOpen}
        selectedId={cityId}
        allowAll
        onSelect={setCityId}
        onClose={() => setCityOpen(false)}
      />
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
  chips: { paddingHorizontal: 20, paddingVertical: 6, gap: 8, alignItems: 'center' },
  note: { color: colors.textSecondary, fontSize: 13, paddingHorizontal: 20, paddingTop: 4 },
  list: { padding: 20, paddingBottom: 40, gap: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
  },
  rowMe: { borderColor: 'rgba(32,200,117,0.5)' },
  position: {
    width: 34,
    color: colors.textSecondary,
    fontSize: 17,
    fontWeight: '900',
    textAlign: 'center',
  },
  name: { color: colors.textPrimary, fontSize: 15, fontWeight: '700' },
  small: { color: colors.textSecondary, fontSize: 12 },
  value: { color: colors.textPrimary, fontSize: 20, fontWeight: '900' },
});
