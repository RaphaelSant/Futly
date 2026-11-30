import {
  REGISTRATION_STATUS_LABELS,
  TEAM_COUNT_LIMITS,
  TEAM_FORMATION_METHODS,
  TEAM_FORMATION_METHOD_LABELS,
  type TeamFormationMethod,
} from '@futly/shared';
import type { MatchListing, Participant, Team } from '@futly/supabase';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert as NativeAlert, StyleSheet, Text, View } from 'react-native';
import { Alert, Button } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { colors } from '@/theme/colors';
import { Chip } from './components';
import {
  useAssignTeamMember,
  useGenerateTeams,
  useJoinMatch,
  useLeaveMatch,
  useParticipants,
  useRosterRealtime,
  useSetPresence,
  useTeams,
} from './hooks';

const TEAM_COUNTS = Array.from(
  { length: TEAM_COUNT_LIMITS.max - TEAM_COUNT_LIMITS.min + 1 },
  (_, i) => i + TEAM_COUNT_LIMITS.min,
);

function SpotsBar({ match }: { match: MatchListing }) {
  const filled = Math.min(match.confirmed_count, match.capacity);
  const free = match.capacity - match.confirmed_count;
  return (
    <View style={{ gap: 8 }}>
      <View style={styles.rowBetween}>
        <Text style={styles.strong}>
          {match.confirmed_count} de {match.capacity} vagas
        </Text>
        <Text style={styles.muted}>
          {free > 0 ? `${free} ${free === 1 ? 'livre' : 'livres'}` : 'Lotada'}
          {match.waitlist_count > 0 ? ` · ${match.waitlist_count} na espera` : ''}
        </Text>
      </View>
      <View
        accessibilityRole="progressbar"
        accessibilityLabel="Vagas preenchidas"
        accessibilityValue={{ min: 0, max: match.capacity, now: filled }}
        style={styles.barTrack}
      >
        <View style={[styles.barFill, { width: `${(filled / match.capacity) * 100}%` }]} />
      </View>
    </View>
  );
}

function MyRegistration({
  match,
  inviteToken,
  open,
}: {
  match: MatchListing;
  inviteToken?: string | undefined;
  open: boolean;
}) {
  const router = useRouter();
  const { session } = useAuth();
  const join = useJoinMatch(match.id, inviteToken);
  const leave = useLeaveMatch(match.id);
  const status = match.my_status;
  const full = match.confirmed_count >= match.capacity;
  const registered = status === 'confirmed' || status === 'waitlisted' || status === 'checked_in';

  if (!session) {
    return (
      <View style={{ gap: 10 }}>
        <Text style={styles.muted}>Entre ou crie sua conta grátis para confirmar presença.</Text>
        <Button title="Entrar" onPress={() => router.push('/sign-in')} />
      </View>
    );
  }

  const confirmLeave = () =>
    NativeAlert.alert(
      status === 'waitlisted' ? 'Sair da lista de espera?' : 'Desistir da partida?',
      status === 'waitlisted'
        ? 'Você perde sua posição na fila.'
        : 'Sua vaga vai para o primeiro da lista de espera.',
      [
        { text: 'Voltar', style: 'cancel' },
        { text: 'Confirmar', style: 'destructive', onPress: () => leave.mutate(undefined) },
      ],
    );

  const error = join.error ?? leave.error;

  return (
    <View style={{ gap: 10 }}>
      {error && <Alert tone="error">{error.message}</Alert>}
      {status === 'checked_in' && (
        <Alert tone="success">Presença registrada pelo organizador.</Alert>
      )}
      {status === 'no_show' && <Alert tone="error">O organizador marcou você como ausente.</Alert>}
      {status === 'confirmed' && <Alert tone="success">Você está confirmado nesta partida.</Alert>}
      {status === 'waitlisted' && (
        <Alert tone="success">
          Você está na lista de espera. Se alguém desistir, você entra automaticamente.
        </Alert>
      )}
      {open && !registered && status !== 'no_show' && (
        <Button
          title={full ? 'Entrar na lista de espera' : 'Confirmar presença'}
          isLoading={join.isPending}
          onPress={() => join.mutate(undefined)}
        />
      )}
      {open && (status === 'confirmed' || status === 'waitlisted') && (
        <Button
          title={status === 'waitlisted' ? 'Sair da lista de espera' : 'Desistir'}
          variant="secondary"
          isLoading={leave.isPending}
          onPress={confirmLeave}
        />
      )}
      {!open && match.status === 'scheduled' && !registered && (
        <Text style={styles.muted}>As inscrições fecharam no início da partida.</Text>
      )}
    </View>
  );
}

const statusColor: Partial<Record<Participant['status'], string>> = {
  checked_in: colors.primary,
  no_show: colors.danger,
  waitlisted: colors.warning,
};

function PlayerRow({
  participant,
  matchId,
  canCheckIn,
}: {
  participant: Participant;
  matchId: string;
  canCheckIn: boolean;
}) {
  const { session } = useAuth();
  const presence = useSetPresence(matchId);
  const isMe = participant.user_id === session?.user.id;
  const color = statusColor[participant.status] ?? colors.textSecondary;

  return (
    <View style={styles.player}>
      <View style={[styles.rowBetween, { gap: 8 }]}>
        <Text style={styles.playerName} numberOfLines={1}>
          {participant.waitlist_position !== null ? `${participant.waitlist_position}º  ` : ''}
          {participant.display_name}
          {isMe ? ' (você)' : ''}
        </Text>
        <Text style={[styles.status, { color }]}>
          {REGISTRATION_STATUS_LABELS[participant.status]}
        </Text>
      </View>
      {canCheckIn && participant.status !== 'waitlisted' && (
        <View style={styles.chips}>
          {participant.status !== 'checked_in' && (
            <Chip
              label="Presente"
              selected={false}
              onPress={() =>
                presence.mutate({ userId: participant.user_id, presence: 'checked_in' })
              }
            />
          )}
          {participant.status !== 'no_show' && (
            <Chip
              label="Ausente"
              selected={false}
              onPress={() => presence.mutate({ userId: participant.user_id, presence: 'no_show' })}
            />
          )}
          {participant.status !== 'confirmed' && (
            <Chip
              label="Desfazer"
              selected={false}
              onPress={() =>
                presence.mutate({ userId: participant.user_id, presence: 'confirmed' })
              }
            />
          )}
          {presence.isPending && <ActivityIndicator color={colors.primary} />}
        </View>
      )}
      {presence.isError && <Text style={styles.error}>{presence.error.message}</Text>}
    </View>
  );
}

function TeamsCard({
  match,
  teams,
  participants,
  isOrganizer,
  editable,
}: {
  match: MatchListing;
  teams: Team[];
  participants: Participant[];
  isOrganizer: boolean;
  editable: boolean;
}) {
  const generate = useGenerateTeams(match.id);
  const assign = useAssignTeamMember(match.id);
  const [teamCount, setTeamCount] = useState(Math.max(teams.length, 2));
  const [method, setMethod] = useState<TeamFormationMethod>(match.team_formation_method);
  const [adjusting, setAdjusting] = useState(false);
  const eligible = participants.filter(
    (p) => p.status === 'confirmed' || p.status === 'checked_in',
  );
  const unassigned = eligible.filter((p) => !p.team_id);
  const canEdit = isOrganizer && editable;

  const run = () => {
    if (teams.length === 0) {
      generate.mutate({ teamCount, method });
      return;
    }
    NativeAlert.alert('Refazer os times?', 'Os times atuais serão substituídos.', [
      { text: 'Voltar', style: 'cancel' },
      { text: 'Refazer', onPress: () => generate.mutate({ teamCount, method }) },
    ]);
  };

  const groups = [
    ...teams.map((team) => ({
      key: team.id,
      title: team.name,
      color: team.color,
      members: eligible.filter((p) => p.team_id === team.id),
    })),
    ...(teams.length > 0 && unassigned.length > 0
      ? [{ key: 'none', title: 'Sem time', color: colors.border, members: unassigned }]
      : []),
  ];

  return (
    <View style={styles.card}>
      <Text style={styles.h2}>Times</Text>
      {teams.length === 0 && <Text style={styles.muted}>Os times ainda não foram montados.</Text>}

      {canEdit && (
        <View style={{ gap: 10 }}>
          <Text style={styles.label}>Quantos times</Text>
          <View style={styles.chips}>
            {TEAM_COUNTS.map((n) => (
              <Chip
                key={n}
                label={String(n)}
                selected={teamCount === n}
                onPress={() => setTeamCount(n)}
              />
            ))}
          </View>
          <Text style={styles.label}>Como montar</Text>
          <View style={styles.chips}>
            {TEAM_FORMATION_METHODS.map((value) => (
              <Chip
                key={value}
                label={TEAM_FORMATION_METHOD_LABELS[value]}
                selected={method === value}
                onPress={() => setMethod(value)}
              />
            ))}
          </View>
          <Text style={styles.muted}>
            {participants.some((p) => p.status === 'checked_in')
              ? 'Entram só os jogadores com presença marcada.'
              : 'Sem check-in feito: entram todos os confirmados.'}
          </Text>
          <Button
            title={teams.length > 0 ? 'Refazer times' : 'Montar times'}
            isLoading={generate.isPending}
            onPress={run}
          />
          {generate.isError && <Alert tone="error">{generate.error.message}</Alert>}
          {teams.length > 0 && (
            <Button
              title={adjusting ? 'Concluir ajustes' : 'Ajustar jogadores'}
              variant="secondary"
              onPress={() => setAdjusting(!adjusting)}
            />
          )}
        </View>
      )}

      {groups.map((group) => (
        <View key={group.key} style={[styles.team, { borderTopColor: group.color }]}>
          <Text style={styles.teamTitle}>
            {group.title} ({group.members.length})
          </Text>
          {group.members.length === 0 && <Text style={styles.muted}>Nenhum jogador.</Text>}
          {group.members.map((member) => (
            <View key={member.user_id} style={{ gap: 6 }}>
              <Text style={styles.playerName}>{member.display_name}</Text>
              {canEdit && adjusting && (
                <View style={styles.chips}>
                  {teams.map((team) => (
                    <Chip
                      key={team.id}
                      label={team.name}
                      selected={member.team_id === team.id}
                      onPress={() => assign.mutate({ userId: member.user_id, teamId: team.id })}
                    />
                  ))}
                </View>
              )}
            </View>
          ))}
        </View>
      ))}
      {assign.isError && <Alert tone="error">{assign.error.message}</Alert>}
    </View>
  );
}

export function RosterSection({
  match,
  inviteToken,
}: {
  match: MatchListing;
  inviteToken?: string | undefined;
}) {
  const { session } = useAuth();
  const [now] = useState(() => Date.now());
  const loggedIn = Boolean(session);
  const isOrganizer = session?.user.id === match.organizer_id;
  const editable = match.status === 'scheduled';
  const open = editable && new Date(match.starts_at).getTime() > now;

  const participants = useParticipants(match.id, loggedIn);
  const teams = useTeams(match.id, loggedIn);
  useRosterRealtime(match.id, loggedIn);

  const list = participants.data ?? [];
  const playing = list.filter((p) => p.status !== 'waitlisted');
  const waitlist = list.filter((p) => p.status === 'waitlisted');

  return (
    <>
      <View style={styles.card}>
        <Text style={styles.h2}>Presença</Text>
        <SpotsBar match={match} />
        <MyRegistration match={match} inviteToken={inviteToken} open={open} />
      </View>

      {loggedIn && (
        <View style={styles.card}>
          <Text style={styles.h2}>Jogadores ({playing.length})</Text>
          {isOrganizer && editable && playing.length > 0 && (
            <Text style={styles.muted}>
              No dia do jogo, marque quem chegou. Ausentes saem dos times.
            </Text>
          )}
          {participants.isPending ? (
            <ActivityIndicator color={colors.primary} accessibilityLabel="Carregando lista" />
          ) : participants.isError ? (
            <Alert tone="error">{participants.error.message}</Alert>
          ) : playing.length === 0 ? (
            <Text style={styles.muted}>Ninguém confirmou ainda. Seja o primeiro!</Text>
          ) : (
            playing.map((p) => (
              <PlayerRow
                key={p.user_id}
                participant={p}
                matchId={match.id}
                canCheckIn={isOrganizer && editable}
              />
            ))
          )}
          {waitlist.length > 0 && (
            <>
              <Text style={[styles.label, { marginTop: 6 }]}>
                Lista de espera ({waitlist.length})
              </Text>
              {waitlist.map((p) => (
                <PlayerRow key={p.user_id} participant={p} matchId={match.id} canCheckIn={false} />
              ))}
            </>
          )}
        </View>
      )}

      {loggedIn && teams.data && (teams.data.length > 0 || isOrganizer) && (
        <TeamsCard
          match={match}
          teams={teams.data}
          participants={list}
          isOrganizer={isOrganizer}
          editable={editable}
        />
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
  h2: { color: colors.textPrimary, fontSize: 17, fontWeight: '800' },
  label: { color: colors.textPrimary, fontSize: 14, fontWeight: '700' },
  strong: { color: colors.textPrimary, fontSize: 15, fontWeight: '700' },
  muted: { color: colors.textSecondary, fontSize: 14, lineHeight: 20 },
  error: { color: colors.danger, fontSize: 12 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  barTrack: {
    height: 8,
    borderRadius: 999,
    backgroundColor: colors.background,
    overflow: 'hidden',
  },
  barFill: { height: '100%', borderRadius: 999, backgroundColor: colors.primary },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  player: {
    gap: 8,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  playerName: { color: colors.textPrimary, fontSize: 15, fontWeight: '600', flexShrink: 1 },
  status: { fontSize: 12, fontWeight: '700' },
  team: {
    borderWidth: 1,
    borderColor: colors.border,
    borderTopWidth: 4,
    borderRadius: 14,
    padding: 12,
    gap: 8,
  },
  teamTitle: { color: colors.textPrimary, fontSize: 15, fontWeight: '800' },
});
