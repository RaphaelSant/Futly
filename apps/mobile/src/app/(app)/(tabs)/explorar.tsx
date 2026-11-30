import {
  MATCH_MODALITIES,
  MATCH_MODALITY_LABELS,
  MATCH_PERIOD_LABELS,
  SEARCH_RADII_KM,
  periodEnd,
  type MatchModality,
  type MatchPeriod,
} from '@futly/shared';
import type { MatchSearchFilters } from '@futly/supabase';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Alert, Button } from '@/components/ui';
import { Chip, EmptyState, MatchCard } from '@/features/matches/components';
import { useCities, useMatchSearch } from '@/features/matches/hooks';
import { MatchesMap } from '@/features/matches/MatchesMap';
import { useCurrentLocation } from '@/hooks/useCurrentLocation';
import { colors } from '@/theme/colors';

const PERIODS = Object.keys(MATCH_PERIOD_LABELS) as MatchPeriod[];

export default function ExploreScreen() {
  const cities = useCities();
  const location = useCurrentLocation();
  const [view, setView] = useState<'list' | 'map'>('list');
  const [cityId, setCityId] = useState<string | null>(null);
  const [cityPickerOpen, setCityPickerOpen] = useState(false);
  const [period, setPeriod] = useState<MatchPeriod>('all');
  const [modality, setModality] = useState<MatchModality | null>(null);
  const [radiusKm, setRadiusKm] = useState(25);

  const userLocation = location.state.status === 'success' ? location.state.coords : undefined;
  const cityName = cities.data?.find((c) => c.id === cityId)?.name;

  const filters = useMemo<MatchSearchFilters>(
    () => ({
      ...(userLocation
        ? { latitude: userLocation.latitude, longitude: userLocation.longitude, radiusKm }
        : { cityId: cityId ?? undefined }),
      modality: modality ?? undefined,
      to: periodEnd(period),
    }),
    [userLocation, radiusKm, cityId, modality, period],
  );
  const search = useMatchSearch(filters);
  const results = search.data ?? [];

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.h1}>Explorar partidas</Text>
        <View style={styles.toggle} accessibilityRole="tablist">
          {(['list', 'map'] as const).map((value) => (
            <Pressable
              key={value}
              accessibilityRole="tab"
              accessibilityState={{ selected: view === value }}
              onPress={() => setView(value)}
              style={[styles.toggleItem, view === value && styles.toggleItemActive]}
            >
              <Text style={[styles.toggleText, view === value && { color: colors.primary }]}>
                {value === 'list' ? 'Lista' : 'Mapa'}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}
        style={styles.chipsRow}
      >
        {userLocation ? (
          <Chip label="📍 Perto de mim ✕" selected onPress={location.clear} />
        ) : (
          <Chip
            label={location.state.status === 'loading' ? 'Localizando…' : '📍 Perto de mim'}
            selected={false}
            onPress={() => void location.request()}
          />
        )}
        {userLocation ? (
          SEARCH_RADII_KM.map((km) => (
            <Chip
              key={km}
              label={`${km} km`}
              selected={radiusKm === km}
              onPress={() => setRadiusKm(km)}
            />
          ))
        ) : (
          <Chip
            label={cityName ? `${cityName} ▾` : 'Todas as cidades ▾'}
            selected={Boolean(cityId)}
            onPress={() => setCityPickerOpen(true)}
          />
        )}
      </ScrollView>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}
        style={styles.chipsRow}
      >
        {PERIODS.map((value) => (
          <Chip
            key={value}
            label={MATCH_PERIOD_LABELS[value]}
            selected={period === value}
            onPress={() => setPeriod(value)}
          />
        ))}
        <View style={styles.divider} />
        {MATCH_MODALITIES.map((value) => (
          <Chip
            key={value}
            label={MATCH_MODALITY_LABELS[value]}
            selected={modality === value}
            onPress={() => setModality(modality === value ? null : value)}
          />
        ))}
      </ScrollView>

      {location.state.status === 'error' && (
        <View style={styles.padded}>
          <Alert tone="error">{location.state.message}</Alert>
        </View>
      )}

      {view === 'map' ? (
        <View style={styles.mapWrap}>
          <MatchesMap listings={results} userLocation={userLocation} />
          {search.isFetching && (
            <View style={styles.mapLoading}>
              <ActivityIndicator color={colors.primary} />
            </View>
          )}
        </View>
      ) : search.isPending ? (
        <ActivityIndicator
          style={{ marginTop: 32 }}
          color={colors.primary}
          accessibilityLabel="Carregando partidas"
        />
      ) : search.isError ? (
        <View style={[styles.padded, { gap: 12 }]}>
          <Alert tone="error">{search.error.message}</Alert>
          <Button
            title="Tentar novamente"
            variant="secondary"
            onPress={() => void search.refetch()}
          />
        </View>
      ) : (
        <FlatList
          data={results}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
          refreshControl={
            <RefreshControl
              refreshing={search.isRefetching}
              onRefresh={() => void search.refetch()}
              tintColor={colors.primary}
            />
          }
          ListHeaderComponent={
            results.length > 0 ? (
              <Text style={styles.count}>
                {results.length} {results.length === 1 ? 'partida' : 'partidas'}
              </Text>
            ) : undefined
          }
          ListEmptyComponent={
            <EmptyState
              title="Nenhuma partida encontrada"
              message={
                userLocation
                  ? 'Aumente a distância ou mude os filtros.'
                  : 'Tente outra cidade, outra data ou outra modalidade.'
              }
            />
          }
          renderItem={({ item }) => <MatchCard match={item} origin={userLocation} />}
        />
      )}

      <Modal
        visible={cityPickerOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setCityPickerOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <SafeAreaView style={styles.modalSheet} edges={['bottom']}>
            <View style={styles.modalHeader}>
              <Text style={styles.h2}>Cidade</Text>
              <Pressable accessibilityRole="button" onPress={() => setCityPickerOpen(false)}>
                <Text style={styles.link}>Fechar</Text>
              </Pressable>
            </View>
            {cities.isError ? (
              <Alert tone="error">Não foi possível carregar as cidades.</Alert>
            ) : (
              <FlatList
                data={[{ id: null, name: 'Todas as cidades de Rondônia' }, ...(cities.data ?? [])]}
                keyExtractor={(item) => item.id ?? 'all'}
                renderItem={({ item }) => (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected: cityId === item.id }}
                    onPress={() => {
                      setCityId(item.id);
                      setCityPickerOpen(false);
                    }}
                    style={styles.cityRow}
                  >
                    <Text
                      style={[styles.cityText, cityId === item.id && { color: colors.primary }]}
                    >
                      {item.name}
                    </Text>
                  </Pressable>
                )}
              />
            )}
          </SafeAreaView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  h1: { color: colors.textPrimary, fontSize: 24, fontWeight: '900', flexShrink: 1 },
  h2: { color: colors.textPrimary, fontSize: 20, fontWeight: '800' },
  toggle: {
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    overflow: 'hidden',
  },
  toggleItem: { paddingHorizontal: 14, minHeight: 40, justifyContent: 'center' },
  toggleItemActive: { backgroundColor: 'rgba(32,200,117,0.1)' },
  toggleText: { color: colors.textSecondary, fontWeight: '700' },
  chipsRow: { flexGrow: 0 },
  chips: { paddingHorizontal: 20, paddingVertical: 6, gap: 8, alignItems: 'center' },
  divider: { width: 1, height: 24, backgroundColor: colors.border, marginHorizontal: 4 },
  padded: { paddingHorizontal: 20, paddingTop: 8 },
  list: { padding: 20, paddingBottom: 40 },
  count: { color: colors.textSecondary, marginBottom: 12 },
  mapWrap: { flex: 1, marginTop: 8 },
  mapLoading: {
    position: 'absolute',
    top: 12,
    alignSelf: 'center',
    backgroundColor: colors.surface,
    borderRadius: 999,
    padding: 8,
  },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  modalSheet: {
    maxHeight: '75%',
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  link: { color: colors.primary, fontWeight: '700', fontSize: 15 },
  cityRow: { paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.border },
  cityText: { color: colors.textPrimary, fontSize: 16 },
});
