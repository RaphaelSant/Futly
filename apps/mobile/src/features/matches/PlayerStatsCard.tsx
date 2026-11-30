import { formatWinRate, winRate } from '@futly/shared';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { colors } from '@/theme/colors';
import { usePlayerStats } from './hooks';

/** Resumo das estatísticas (derivadas de partidas encerradas, nunca do cliente). */
export function PlayerStatsCard({ userId }: { userId: string }) {
  const stats = usePlayerStats(userId);
  if (stats.isPending)
    return (
      <ActivityIndicator color={colors.primary} accessibilityLabel="Carregando estatísticas" />
    );
  if (stats.isError) return null;
  const s = stats.data;
  const rate = winRate({ wins: s.wins, draws: s.draws, losses: s.losses });
  const items = [
    { label: 'Partidas', value: String(s.matches_played) },
    { label: 'Gols', value: String(s.goals) },
    { label: 'Assist.', value: String(s.assists) },
    { label: 'Aprov.', value: formatWinRate(rate) },
  ];
  return (
    <View style={styles.card}>
      <Text style={styles.title}>Suas estatísticas</Text>
      {s.matches_played === 0 ? (
        <Text style={styles.muted}>Aparecem depois da primeira partida encerrada com súmula.</Text>
      ) : (
        <>
          <View style={styles.grid}>
            {items.map((item) => (
              <View key={item.label} style={styles.stat}>
                <Text style={styles.value}>{item.value}</Text>
                <Text style={styles.label}>{item.label}</Text>
              </View>
            ))}
          </View>
          <Text style={styles.muted}>
            {s.wins}V · {s.draws}E · {s.losses}D · {s.saves} defesas · {s.nutmegs} canetas
          </Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 20,
    padding: 16,
    gap: 10,
  },
  title: { color: colors.textPrimary, fontSize: 16, fontWeight: '800' },
  grid: { flexDirection: 'row', justifyContent: 'space-between' },
  stat: { alignItems: 'center', flex: 1 },
  value: { color: colors.textPrimary, fontSize: 22, fontWeight: '900' },
  label: { color: colors.textSecondary, fontSize: 12 },
  muted: { color: colors.textSecondary, fontSize: 13 },
});
