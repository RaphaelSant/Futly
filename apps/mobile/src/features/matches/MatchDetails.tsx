import {
  SKILL_LEVEL_LABELS,
  TEAM_FORMATION_METHOD_LABELS,
  formatMatchDay,
  formatPriceCents,
  formatTimeRange,
} from '@futly/shared';
import type { MatchListing } from '@futly/supabase';
import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Alert as NativeAlert,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Alert, Button } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { colors } from '@/theme/colors';
import { MatchBadges } from './components';
import { useCancelMatch, useInviteToken } from './hooks';
import { VenueMap } from './MatchesMap';
import { RosterSection } from './RosterSection';
import { ScoresheetSection } from './ScoresheetSection';

/** URL pública do web, usada nos links compartilhados. Sem ela, usa o deep link do app. */
const WEB_URL = process.env.EXPO_PUBLIC_WEB_URL?.replace(/\/$/, '');

function shareUrl(path: string): string {
  return WEB_URL ? `${WEB_URL}${path}` : Linking.createURL(path);
}

function openInMaps(match: MatchListing) {
  const { venue_latitude: lat, venue_longitude: lng } = match;
  const label = encodeURIComponent(match.venue_name);
  const url =
    Platform.OS === 'ios'
      ? `http://maps.apple.com/?ll=${lat},${lng}&q=${label}`
      : `geo:${lat},${lng}?q=${lat},${lng}(${label})`;
  void Linking.openURL(url).catch(() =>
    Linking.openURL(`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=17/${lat}/${lng}`),
  );
}

function Info({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.info}>
      <Text style={styles.infoLabel}>{label.toUpperCase()}</Text>
      <Text style={styles.infoValue}>{children}</Text>
    </View>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.card}>
      <Text style={styles.h2}>{title}</Text>
      {children}
    </View>
  );
}

function OrganizerPanel({ match }: { match: MatchListing }) {
  const router = useRouter();
  const isPrivate = match.visibility === 'private';
  const token = useInviteToken(match.id, isPrivate);
  const cancel = useCancelMatch(match.id);

  if (match.status !== 'scheduled') return null;

  const url = isPrivate
    ? token.data
      ? shareUrl(`/convite/${token.data}`)
      : null
    : shareUrl(`/partidas/${match.id}`);

  const confirmCancel = () =>
    NativeAlert.alert(
      'Cancelar partida?',
      'Isso não pode ser desfeito. A partida continua visível com o aviso de cancelada.',
      [
        { text: 'Voltar', style: 'cancel' },
        { text: 'Cancelar partida', style: 'destructive', onPress: () => cancel.mutate() },
      ],
    );

  return (
    <View style={[styles.card, { borderColor: 'rgba(32,200,117,0.5)' }]}>
      <Text style={styles.h2}>Você organiza esta partida</Text>
      <Text style={styles.muted}>
        {isPrivate
          ? 'Partida privada: só quem tiver o link consegue ver.'
          : 'Compartilhe o link com a galera.'}
      </Text>
      {token.isError && <Alert tone="error">Não foi possível carregar o link de convite.</Alert>}
      {url ? (
        <Button
          title="Compartilhar link"
          onPress={() =>
            void Share.share({
              message: `${match.title} — ${formatMatchDay(match.starts_at)}\n${url}`,
            })
          }
        />
      ) : (
        !token.isError && <ActivityIndicator color={colors.primary} />
      )}
      {cancel.isError && <Alert tone="error">{cancel.error.message}</Alert>}
      <Button
        title="Editar partida"
        variant="secondary"
        onPress={() => router.push({ pathname: '/partidas/editar/[id]', params: { id: match.id } })}
      />
      <Button
        title="Cancelar partida"
        variant="secondary"
        isLoading={cancel.isPending}
        onPress={confirmCancel}
      />
    </View>
  );
}

export function MatchDetails({
  match,
  inviteToken,
}: {
  match: MatchListing;
  inviteToken?: string | undefined;
}) {
  const { session } = useAuth();
  const isOrganizer = session?.user.id === match.organizer_id;
  const neighborhood = match.venue_neighborhood ? `${match.venue_neighborhood} · ` : '';

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={{ gap: 6 }}>
        <Text style={styles.h1}>{match.title}</Text>
        <Text style={styles.muted}>
          {formatMatchDay(match.starts_at)} · {formatTimeRange(match.starts_at, match.ends_at)}
        </Text>
        <MatchBadges match={match} />
      </View>

      {match.status === 'cancelled' && (
        <Alert tone="error">Esta partida foi cancelada pelo organizador.</Alert>
      )}

      {isOrganizer && <OrganizerPanel match={match} />}

      <View style={[styles.card, styles.grid]}>
        <Info label="Vagas">{match.capacity} jogadores</Info>
        <Info label="Nível">
          {match.skill_level ? SKILL_LEVEL_LABELS[match.skill_level] : 'Todos os níveis'}
        </Info>
        <Info label="Valor por jogador">{formatPriceCents(match.price_cents)}</Info>
        <Info label="Times">{TEAM_FORMATION_METHOD_LABELS[match.team_formation_method]}</Info>
        {match.organizer_name && <Info label="Organizador">{match.organizer_name}</Info>}
      </View>

      <View style={[styles.card, { padding: 0, overflow: 'hidden' }]}>
        <VenueMap
          coordinate={{ latitude: match.venue_latitude, longitude: match.venue_longitude }}
          title={match.venue_name}
        />
        <View style={{ padding: 16, gap: 2 }}>
          <Text style={styles.venueName}>{match.venue_name}</Text>
          <Text style={styles.muted}>{match.venue_address}</Text>
          <Text style={styles.muted}>
            {neighborhood}
            {match.city_name} – {match.state_code}
          </Text>
          <Pressable
            accessibilityRole="link"
            onPress={() => openInMaps(match)}
            style={{ marginTop: 8 }}
          >
            <Text style={styles.link}>Abrir no app de mapas ↗</Text>
          </Pressable>
        </View>
      </View>

      {match.description && (
        <Section title="Sobre a partida">
          <Text style={styles.muted}>{match.description}</Text>
        </Section>
      )}
      {match.rules && (
        <Section title="Regras e observações">
          <Text style={styles.muted}>{match.rules}</Text>
        </Section>
      )}

      <ScoresheetSection match={match} />
      <RosterSection match={match} inviteToken={inviteToken} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, gap: 16, paddingBottom: 48 },
  h1: { color: colors.textPrimary, fontSize: 26, fontWeight: '900' },
  h2: { color: colors.textPrimary, fontSize: 17, fontWeight: '800' },
  muted: { color: colors.textSecondary, fontSize: 14, lineHeight: 20 },
  small: { fontSize: 12 },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 18,
    padding: 16,
    gap: 10,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 14 },
  info: { width: '50%', gap: 2 },
  infoLabel: { color: colors.textSecondary, fontSize: 11, fontWeight: '700', letterSpacing: 0.5 },
  infoValue: { color: colors.textPrimary, fontSize: 15, fontWeight: '600' },
  venueName: { color: colors.textPrimary, fontSize: 16, fontWeight: '800' },
  link: { color: colors.primary, fontWeight: '700' },
});
