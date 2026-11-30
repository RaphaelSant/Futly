import {
  MATCH_MODALITY_LABELS,
  MATCH_STATUS_LABELS,
  REGISTRATION_STATUS_LABELS,
  SKILL_LEVEL_LABELS,
  distanceKm,
  formatDistance,
  formatMatchWhen,
  formatPriceCents,
  type Coordinates,
} from '@futly/shared';
import type { MatchListing } from '@futly/supabase';
import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '@/theme/colors';

type BadgeTone = 'neutral' | 'primary' | 'danger';

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: BadgeTone }) {
  return (
    <View
      style={[
        styles.badge,
        tone === 'primary' && styles.badgePrimary,
        tone === 'danger' && styles.badgeDanger,
      ]}
    >
      <Text
        style={[
          styles.badgeText,
          tone === 'primary' && { color: colors.primary },
          tone === 'danger' && { color: '#FCA5A5' },
        ]}
      >
        {children}
      </Text>
    </View>
  );
}

export function MatchBadges({ match }: { match: MatchListing }) {
  return (
    <View style={styles.badges}>
      <Badge tone="primary">{MATCH_MODALITY_LABELS[match.modality]}</Badge>
      <Badge tone={match.confirmed_count >= match.capacity ? 'danger' : 'neutral'}>
        {match.confirmed_count}/{match.capacity} vagas
      </Badge>
      {match.my_status && match.my_status !== 'cancelled' && (
        <Badge tone="primary">{REGISTRATION_STATUS_LABELS[match.my_status]}</Badge>
      )}
      <Badge>{match.skill_level ? SKILL_LEVEL_LABELS[match.skill_level] : 'Todos os níveis'}</Badge>
      <Badge>{formatPriceCents(match.price_cents)}</Badge>
      {match.status !== 'scheduled' && (
        <Badge tone={match.status === 'cancelled' ? 'danger' : 'neutral'}>
          {MATCH_STATUS_LABELS[match.status]}
        </Badge>
      )}
      {match.visibility === 'private' && <Badge>🔒 Privada</Badge>}
    </View>
  );
}

export function MatchCard({
  match,
  origin,
}: {
  match: MatchListing;
  origin?: Coordinates | undefined;
}) {
  const router = useRouter();
  const distance = origin
    ? distanceKm(origin, { latitude: match.venue_latitude, longitude: match.venue_longitude })
    : null;
  const neighborhood = match.venue_neighborhood ? ` · ${match.venue_neighborhood}` : '';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${match.title}, ${formatMatchWhen(match.starts_at, match.ends_at)}, ${match.venue_name}`}
      onPress={() => router.push({ pathname: '/partidas/[id]', params: { id: match.id } })}
      style={({ pressed }) => [styles.card, pressed && { borderColor: colors.primary }]}
    >
      <View style={styles.cardHeader}>
        <Text style={styles.when}>
          {formatMatchWhen(match.starts_at, match.ends_at).toUpperCase()}
        </Text>
        {distance !== null && <Text style={styles.distance}>{formatDistance(distance)}</Text>}
      </View>
      <Text style={styles.title} numberOfLines={1}>
        {match.title}
      </Text>
      <Text style={styles.muted} numberOfLines={1}>
        {match.venue_name}
        {neighborhood} · {match.city_name}
      </Text>
      <MatchBadges match={match} />
      {match.organizer_name && (
        <Text style={[styles.muted, styles.small]}>Organizada por {match.organizer_name}</Text>
      )}
    </Pressable>
  );
}

export function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.chip, selected && styles.chipSelected]}
    >
      <Text style={[styles.chipText, selected && { color: colors.primary }]}>{label}</Text>
    </Pressable>
  );
}

export function EmptyState({ title, message }: { title: string; message: string }) {
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={[styles.muted, { textAlign: 'center' }]}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 18,
    padding: 16,
    gap: 4,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  when: { color: colors.primary, fontSize: 12, fontWeight: '700', letterSpacing: 0.5 },
  distance: { color: colors.textSecondary, fontSize: 12, fontWeight: '600' },
  title: { color: colors.textPrimary, fontSize: 17, fontWeight: '800' },
  muted: { color: colors.textSecondary, fontSize: 14 },
  small: { fontSize: 12, marginTop: 6 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  badge: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  badgePrimary: { borderColor: 'rgba(32,200,117,0.4)', backgroundColor: 'rgba(32,200,117,0.1)' },
  badgeDanger: { borderColor: 'rgba(239,68,68,0.4)', backgroundColor: 'rgba(239,68,68,0.1)' },
  badgeText: { color: colors.textSecondary, fontSize: 12, fontWeight: '600' },
  chip: {
    minHeight: 40,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: 14,
    backgroundColor: colors.surface,
  },
  chipSelected: { borderColor: colors.primary, backgroundColor: 'rgba(32,200,117,0.1)' },
  chipText: { color: colors.textSecondary, fontSize: 14, fontWeight: '600' },
  empty: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
    borderRadius: 18,
    padding: 24,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: { color: colors.textPrimary, fontSize: 17, fontWeight: '800' },
});
