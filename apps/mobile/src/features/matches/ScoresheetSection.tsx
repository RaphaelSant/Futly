import {
  MATCH_EVENT_TYPES,
  MATCH_EVENT_TYPE_ICONS,
  MATCH_EVENT_TYPE_LABELS,
  suggestScore,
  type MatchEventType,
} from '@futly/shared';
import type { MatchEvent, MatchListing, MatchResult, Participant, Team } from '@futly/supabase';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert as NativeAlert,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Alert, Button, Field } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { colors } from '@/theme/colors';
import { Chip } from './components';
import {
  useFinalizeMatch,
  useMatchEvents,
  useMatchResult,
  useParticipants,
  useRecordEvent,
  useReopenMatch,
  useTeams,
  useVoidEvent,
} from './hooks';

function Scoreboard({ result }: { result: MatchResult }) {
  if (!result.has_result) {
    return (
      <View style={styles.card}>
        <Text style={styles.kicker}>PARTIDA ENCERRADA</Text>
        <Text style={styles.muted}>Sem placar oficial (não havia 2 times).</Text>
      </View>
    );
  }
  const winner = result.winner_team_id;
  return (
    <View
      style={[styles.card, { alignItems: 'center' }]}
      accessible
      accessibilityLabel={`${result.team_a_name} ${result.team_a_score} x ${result.team_b_score} ${result.team_b_name}`}
    >
      <Text style={styles.kicker}>RESULTADO FINAL</Text>
      <View style={styles.scoreRow}>
        <Text style={[styles.teamName, winner === result.team_a_id && { color: colors.primary }]}>
          {result.team_a_name}
        </Text>
        <Text style={styles.score}>
          {result.team_a_score} x {result.team_b_score}
        </Text>
        <Text style={[styles.teamName, winner === result.team_b_id && { color: colors.primary }]}>
          {result.team_b_name}
        </Text>
      </View>
      {!winner && <Text style={styles.muted}>Empate</Text>}
    </View>
  );
}

function eventLine(event: MatchEvent): string {
  if (!event.related_player_name) return event.player_name;
  if (event.event_type === 'goal')
    return `${event.player_name} (assist. ${event.related_player_name})`;
  return `${event.player_name} em ${event.related_player_name}`;
}

function EventRow({ event, canVoid }: { event: MatchEvent; canVoid: boolean }) {
  const voidEvent = useVoidEvent();
  const [voiding, setVoiding] = useState(false);
  const [reason, setReason] = useState('');
  const voided = event.status === 'voided';

  return (
    <View style={styles.eventRow}>
      <View style={styles.rowBetween}>
        <Text style={[styles.eventText, voided && styles.voided]} numberOfLines={2}>
          {event.minute !== null ? `${event.minute}'  ` : ''}
          {MATCH_EVENT_TYPE_ICONS[event.event_type]} {MATCH_EVENT_TYPE_LABELS[event.event_type]} ·{' '}
          {eventLine(event)}
        </Text>
        {canVoid && !voided && !voiding && (
          <Pressable accessibilityRole="button" onPress={() => setVoiding(true)} hitSlop={8}>
            <Text style={styles.link}>Anular</Text>
          </Pressable>
        )}
      </View>
      {voided && event.void_reason && (
        <Text style={styles.small}>Anulado: {event.void_reason}</Text>
      )}
      {voiding && (
        <View style={{ gap: 8 }}>
          <Field
            label="Motivo da anulação"
            value={reason}
            onChangeText={setReason}
            placeholder="Ex.: impedimento"
          />
          {voidEvent.isError && <Alert tone="error">{voidEvent.error.message}</Alert>}
          <Button
            title="Anular lance"
            isLoading={voidEvent.isPending}
            onPress={() =>
              voidEvent.mutate(
                { eventId: event.id, reason },
                { onSuccess: () => setVoiding(false) },
              )
            }
          />
          <Button title="Voltar" variant="secondary" onPress={() => setVoiding(false)} />
        </View>
      )}
    </View>
  );
}

function RecordEventForm({ matchId, players }: { matchId: string; players: Participant[] }) {
  const record = useRecordEvent(matchId);
  const [type, setType] = useState<MatchEventType>('goal');
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [relatedId, setRelatedId] = useState<string | null>(null);
  const [minute, setMinute] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const relatedLabel =
    type === 'goal' ? 'Assistência de (opcional)' : type === 'nutmeg' ? 'Em quem (opcional)' : null;

  const submit = () => {
    setFormError(null);
    if (!playerId) {
      setFormError('Escolha o jogador.');
      return;
    }
    const minuteNumber = minute === '' ? null : Number(minute);
    if (
      minuteNumber !== null &&
      (!Number.isInteger(minuteNumber) || minuteNumber < 0 || minuteNumber > 300)
    ) {
      setFormError('Minuto inválido (0 a 300).');
      return;
    }
    record.mutate(
      { type, playerId, relatedPlayerId: relatedLabel ? relatedId : null, minute: minuteNumber },
      {
        onSuccess: () => {
          setPlayerId(null);
          setRelatedId(null);
          setMinute('');
        },
      },
    );
  };

  return (
    <View style={[styles.card, { backgroundColor: colors.background }]}>
      <Text style={styles.h3}>Registrar lance</Text>
      <View style={styles.chips}>
        {MATCH_EVENT_TYPES.map((value) => (
          <Chip
            key={value}
            label={`${MATCH_EVENT_TYPE_ICONS[value]} ${MATCH_EVENT_TYPE_LABELS[value]}`}
            selected={type === value}
            onPress={() => setType(value)}
          />
        ))}
      </View>
      <Text style={styles.label}>Jogador</Text>
      <View style={styles.chips}>
        {players.map((p) => (
          <Chip
            key={p.user_id}
            label={p.display_name}
            selected={playerId === p.user_id}
            onPress={() => setPlayerId(p.user_id)}
          />
        ))}
      </View>
      {relatedLabel && (
        <>
          <Text style={styles.label}>{relatedLabel}</Text>
          <View style={styles.chips}>
            {players
              .filter((p) => p.user_id !== playerId)
              .map((p) => (
                <Chip
                  key={p.user_id}
                  label={p.display_name}
                  selected={relatedId === p.user_id}
                  onPress={() => setRelatedId(relatedId === p.user_id ? null : p.user_id)}
                />
              ))}
          </View>
        </>
      )}
      <Field
        label="Minuto (opcional)"
        keyboardType="number-pad"
        value={minute}
        onChangeText={setMinute}
      />
      {(formError ?? record.error?.message) && (
        <Alert tone="error">{formError ?? record.error?.message}</Alert>
      )}
      <Button title="Adicionar à súmula" isLoading={record.isPending} onPress={submit} />
    </View>
  );
}

function FinalizePanel({
  matchId,
  teams,
  events,
}: {
  matchId: string;
  teams: Team[];
  events: MatchEvent[];
}) {
  const finalize = useFinalizeMatch(matchId);
  const twoTeams = teams.length === 2;
  const teamA = twoTeams ? teams[0] : undefined;
  const teamB = twoTeams ? teams[1] : undefined;
  const suggested = teamA && teamB ? suggestScore(events, teamA.id, teamB.id) : null;
  const [scoreA, setScoreA] = useState(String(suggested?.teamA ?? 0));
  const [scoreB, setScoreB] = useState(String(suggested?.teamB ?? 0));

  const parse = (v: string) => (/^\d{1,2}$/.test(v) ? Number(v) : null);
  const a = parse(scoreA);
  const b = parse(scoreB);

  const confirm = () => {
    if (twoTeams && (a === null || b === null)) return;
    NativeAlert.alert(
      'Encerrar partida?',
      'A súmula fecha e as estatísticas são calculadas. Para corrigir, será preciso reabrir com um motivo.',
      [
        { text: 'Voltar', style: 'cancel' },
        {
          text: 'Encerrar',
          onPress: () =>
            finalize.mutate(twoTeams && a !== null && b !== null ? { teamA: a, teamB: b } : null),
        },
      ],
    );
  };

  return (
    <View style={[styles.card, { backgroundColor: colors.background }]}>
      <Text style={styles.h3}>Encerrar partida</Text>
      {teamA && teamB ? (
        <>
          <View style={styles.scoreInputs}>
            <View style={{ flex: 1 }}>
              <Field
                label={teamA.name}
                keyboardType="number-pad"
                value={scoreA}
                onChangeText={setScoreA}
              />
            </View>
            <Text style={styles.x}>x</Text>
            <View style={{ flex: 1 }}>
              <Field
                label={teamB.name}
                keyboardType="number-pad"
                value={scoreB}
                onChangeText={setScoreB}
              />
            </View>
          </View>
          {suggested && (
            <Text style={styles.small}>
              Pela súmula: {suggested.teamA} x {suggested.teamB}. Ajuste se algum gol não foi
              registrado.
            </Text>
          )}
        </>
      ) : (
        <Text style={styles.muted}>
          {teams.length === 0 ? 'Não há times montados' : `Há ${teams.length} times`}: a partida
          será encerrada sem placar. Os lances contam nas estatísticas.
        </Text>
      )}
      {finalize.isError && <Alert tone="error">{finalize.error.message}</Alert>}
      <Button title="Encerrar partida" isLoading={finalize.isPending} onPress={confirm} />
    </View>
  );
}

function ReopenPanel({ matchId }: { matchId: string }) {
  const reopen = useReopenMatch(matchId);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  if (!open)
    return (
      <Button title="Reabrir para corrigir" variant="secondary" onPress={() => setOpen(true)} />
    );
  return (
    <View style={{ gap: 8 }}>
      <Field
        label="Motivo da correção"
        placeholder="Ex.: gol registrado para o jogador errado"
        value={reason}
        onChangeText={setReason}
      />
      {reopen.isError && <Alert tone="error">{reopen.error.message}</Alert>}
      <Button
        title="Reabrir partida"
        isLoading={reopen.isPending}
        onPress={() => reopen.mutate(reason)}
      />
      <Button title="Voltar" variant="secondary" onPress={() => setOpen(false)} />
    </View>
  );
}

export function ScoresheetSection({ match }: { match: MatchListing }) {
  const { session } = useAuth();
  const [now] = useState(() => Date.now());
  const finished = match.status === 'finished';
  const started = new Date(match.starts_at).getTime() <= now;
  const loggedIn = Boolean(session);
  const isOrganizer = session?.user.id === match.organizer_id;
  const visible = match.status !== 'cancelled' && (started || finished);

  const result = useMatchResult(match.id, visible && finished);
  const events = useMatchEvents(match.id, visible && loggedIn);
  const teams = useTeams(match.id, visible && loggedIn);
  const participants = useParticipants(match.id, visible && loggedIn);

  if (!visible) return null;

  const players = (participants.data ?? []).filter(
    (p) => p.status === 'confirmed' || p.status === 'checked_in',
  );
  const list = events.data ?? [];
  const canEdit = isOrganizer && !finished;

  return (
    <>
      {finished && result.data && <Scoreboard result={result.data} />}
      {loggedIn ? (
        <View style={styles.card}>
          <Text style={styles.h2}>Súmula</Text>
          {events.isPending ? (
            <ActivityIndicator color={colors.primary} accessibilityLabel="Carregando súmula" />
          ) : events.isError ? (
            <Alert tone="error">{events.error.message}</Alert>
          ) : list.length === 0 ? (
            <Text style={styles.muted}>Nenhum lance registrado.</Text>
          ) : (
            list.map((event) => <EventRow key={event.id} event={event} canVoid={canEdit} />)
          )}
          {canEdit && <RecordEventForm matchId={match.id} players={players} />}
          {canEdit && teams.data && (
            <FinalizePanel
              key={`${teams.data.length}-${list.length}`}
              matchId={match.id}
              teams={teams.data}
              events={list}
            />
          )}
          {finished && isOrganizer && <ReopenPanel matchId={match.id} />}
        </View>
      ) : (
        <View style={styles.card}>
          <Text style={styles.muted}>Entre na sua conta para ver a súmula com os lances.</Text>
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 18,
    padding: 16,
    gap: 12,
  },
  kicker: { color: colors.textSecondary, fontSize: 11, fontWeight: '700', letterSpacing: 1.5 },
  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  teamName: { color: colors.textPrimary, fontSize: 16, fontWeight: '800', flexShrink: 1 },
  score: { color: colors.textPrimary, fontSize: 34, fontWeight: '900' },
  h2: { color: colors.textPrimary, fontSize: 17, fontWeight: '800' },
  h3: { color: colors.textPrimary, fontSize: 15, fontWeight: '800' },
  label: { color: colors.textPrimary, fontSize: 14, fontWeight: '700' },
  muted: { color: colors.textSecondary, fontSize: 14, lineHeight: 20 },
  small: { color: colors.textSecondary, fontSize: 12 },
  link: { color: colors.primary, fontWeight: '700' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  eventRow: { gap: 6, paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.border },
  eventText: { color: colors.textPrimary, fontSize: 14, flexShrink: 1 },
  voided: { textDecorationLine: 'line-through', opacity: 0.5 },
  scoreInputs: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  x: { color: colors.textSecondary, fontSize: 20, fontWeight: '900', paddingBottom: 12 },
});
