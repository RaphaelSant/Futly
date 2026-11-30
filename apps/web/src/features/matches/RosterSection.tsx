import {
  REGISTRATION_STATUS_LABELS,
  TEAM_COUNT_LIMITS,
  TEAM_FORMATION_METHODS,
  TEAM_FORMATION_METHOD_LABELS,
  type TeamFormationMethod,
} from '@futly/shared';
import type { MatchListing, Participant, Team } from '@futly/supabase';
import { useState } from 'react';
import { Link } from 'react-router';
import { Alert, Button, Card, Select, Spinner } from '../../components/ui';
import { useAuth } from '../auth/authContext';
import {
  useAssignTeamMember,
  useGenerateTeams,
  useJoinMatch,
  useLeaveMatch,
  useParticipants,
  useRosterRealtime,
  useSetPresence,
  useTeams,
} from './queries';

function isOpen(match: MatchListing, now: number): boolean {
  return match.status === 'scheduled' && new Date(match.starts_at).getTime() > now;
}

// ---------------------------------------------------------------------------
// Vagas
// ---------------------------------------------------------------------------
function SpotsBar({ match }: { match: MatchListing }) {
  const filled = Math.min(match.confirmed_count, match.capacity);
  const percent = Math.round((filled / match.capacity) * 100);
  const free = match.capacity - match.confirmed_count;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm font-semibold">
          {match.confirmed_count} de {match.capacity} vagas preenchidas
        </p>
        <p className="text-sm text-text-secondary">
          {free > 0 ? `${free} ${free === 1 ? 'vaga livre' : 'vagas livres'}` : 'Lotada'}
          {match.waitlist_count > 0 && ` · ${match.waitlist_count} na espera`}
        </p>
      </div>
      <div
        role="progressbar"
        aria-label="Vagas preenchidas"
        aria-valuemin={0}
        aria-valuemax={match.capacity}
        aria-valuenow={filled}
        className="h-2 overflow-hidden rounded-full bg-background"
      >
        <div className="h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Minha inscrição
// ---------------------------------------------------------------------------
function MyRegistration({
  match,
  inviteToken,
  open,
}: {
  match: MatchListing;
  inviteToken?: string | undefined;
  open: boolean;
}) {
  const { user } = useAuth();
  const join = useJoinMatch(match.id, inviteToken);
  const leave = useLeaveMatch(match.id);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const status = match.my_status;
  const full = match.confirmed_count >= match.capacity;

  if (!user) {
    return (
      <Alert tone="info">
        <Link to="/entrar" className="font-semibold text-primary hover:underline">
          Entre
        </Link>{' '}
        ou{' '}
        <Link to="/cadastro" className="font-semibold text-primary hover:underline">
          crie sua conta grátis
        </Link>{' '}
        para confirmar presença.
      </Alert>
    );
  }

  const error = join.error ?? leave.error;
  const registered = status === 'confirmed' || status === 'waitlisted' || status === 'checked_in';

  return (
    <div className="flex flex-col gap-3">
      {error && <Alert tone="error">{error.message}</Alert>}
      {status === 'checked_in' && (
        <Alert tone="success">Presença registrada pelo organizador.</Alert>
      )}
      {status === 'no_show' && (
        <Alert tone="warning">O organizador marcou você como ausente.</Alert>
      )}
      {status === 'confirmed' && <Alert tone="success">Você está confirmado nesta partida.</Alert>}
      {status === 'waitlisted' && (
        <Alert tone="info">
          Você está na lista de espera. Se alguém desistir, você entra automaticamente.
        </Alert>
      )}

      {open && !registered && status !== 'no_show' && (
        <Button
          isLoading={join.isPending}
          onClick={() => join.mutate(undefined)}
          className="self-start"
        >
          {full ? 'Entrar na lista de espera' : 'Confirmar presença'}
        </Button>
      )}
      {open && (status === 'confirmed' || status === 'waitlisted') && (
        <div className="flex flex-wrap items-center gap-2">
          {confirmLeave ? (
            <>
              <Button
                variant="danger"
                isLoading={leave.isPending}
                onClick={() => leave.mutate(undefined, { onSettled: () => setConfirmLeave(false) })}
              >
                {status === 'waitlisted' ? 'Sair da lista de espera' : 'Confirmar desistência'}
              </Button>
              <Button variant="ghost" onClick={() => setConfirmLeave(false)}>
                Voltar
              </Button>
            </>
          ) : (
            <Button variant="secondary" onClick={() => setConfirmLeave(true)}>
              {status === 'waitlisted' ? 'Sair da lista de espera' : 'Desistir'}
            </Button>
          )}
        </div>
      )}
      {!open && match.status === 'scheduled' && !registered && (
        <p className="text-sm text-text-secondary">As inscrições fecharam no início da partida.</p>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Lista de presença
// ---------------------------------------------------------------------------
const statusTone: Record<string, string> = {
  checked_in: 'border-primary/40 bg-primary/10 text-primary',
  no_show: 'border-danger/40 bg-danger/10 text-red-300',
  confirmed: 'border-border text-text-secondary',
  waitlisted: 'border-warning/40 bg-warning/10 text-amber-200',
};

function PlayerRow({
  participant,
  isOrganizer,
  matchId,
  editable,
}: {
  participant: Participant;
  isOrganizer: boolean;
  matchId: string;
  editable: boolean;
}) {
  const presence = useSetPresence(matchId);
  const { user } = useAuth();
  const isMe = participant.user_id === user?.id;
  const canCheckIn = isOrganizer && editable && participant.status !== 'waitlisted';

  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-2.5">
      <div className="flex min-w-0 items-center gap-2">
        {participant.waitlist_position !== null && (
          <span className="w-6 text-right text-xs font-bold text-text-secondary">
            {participant.waitlist_position}º
          </span>
        )}
        <span className="truncate text-sm font-medium">
          {participant.display_name}
          {isMe && <span className="text-text-secondary"> (você)</span>}
        </span>
        <span
          className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${statusTone[participant.status] ?? ''}`}
        >
          {REGISTRATION_STATUS_LABELS[participant.status]}
        </span>
      </div>
      {canCheckIn && (
        <div className="flex gap-1" aria-label={`Presença de ${participant.display_name}`}>
          {participant.status !== 'checked_in' && (
            <Button
              variant="secondary"
              className="min-h-9 px-3 text-xs"
              disabled={presence.isPending}
              onClick={() =>
                presence.mutate({ userId: participant.user_id, presence: 'checked_in' })
              }
            >
              Presente
            </Button>
          )}
          {participant.status !== 'no_show' && (
            <Button
              variant="ghost"
              className="min-h-9 px-3 text-xs"
              disabled={presence.isPending}
              onClick={() => presence.mutate({ userId: participant.user_id, presence: 'no_show' })}
            >
              Ausente
            </Button>
          )}
          {participant.status !== 'confirmed' && (
            <Button
              variant="ghost"
              className="min-h-9 px-3 text-xs"
              disabled={presence.isPending}
              onClick={() =>
                presence.mutate({ userId: participant.user_id, presence: 'confirmed' })
              }
            >
              Desfazer
            </Button>
          )}
        </div>
      )}
      {presence.isError && (
        <p role="alert" className="w-full text-xs text-danger">
          {presence.error.message}
        </p>
      )}
    </li>
  );
}

// ---------------------------------------------------------------------------
// Times
// ---------------------------------------------------------------------------
function TeamsBoard({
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
  const [confirmRegenerate, setConfirmRegenerate] = useState(false);

  const eligible = participants.filter(
    (p) => p.status === 'confirmed' || p.status === 'checked_in',
  );
  const unassigned = eligible.filter((p) => !p.team_id);
  const anyCheckedIn = participants.some((p) => p.status === 'checked_in');

  const run = () => {
    setConfirmRegenerate(false);
    generate.mutate({ teamCount, method });
  };

  return (
    <Card className="flex flex-col gap-4">
      <div>
        <h2 className="text-lg font-bold">Times</h2>
        <p className="mt-1 text-sm text-text-secondary">
          {teams.length === 0
            ? 'Os times ainda não foram montados.'
            : `Montagem: ${TEAM_FORMATION_METHOD_LABELS[match.team_formation_method]} (padrão da partida).`}
        </p>
      </div>

      {isOrganizer && editable && (
        <div className="flex flex-col gap-3 rounded-xl border border-border bg-background p-4">
          <p className="text-sm text-text-secondary">
            {anyCheckedIn
              ? 'Entram nos times só os jogadores com presença marcada.'
              : 'Sem check-in feito: entram todos os confirmados.'}
          </p>
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1 text-sm font-semibold">
              Quantos times
              <Select
                value={teamCount}
                onChange={(event) => setTeamCount(Number(event.target.value))}
                className="w-28"
              >
                {Array.from(
                  { length: TEAM_COUNT_LIMITS.max - TEAM_COUNT_LIMITS.min + 1 },
                  (_, i) => i + TEAM_COUNT_LIMITS.min,
                ).map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </Select>
            </label>
            <label className="flex flex-col gap-1 text-sm font-semibold">
              Como montar
              <Select
                value={method}
                onChange={(event) => setMethod(event.target.value as TeamFormationMethod)}
              >
                {TEAM_FORMATION_METHODS.map((value) => (
                  <option key={value} value={value}>
                    {TEAM_FORMATION_METHOD_LABELS[value]}
                  </option>
                ))}
              </Select>
            </label>
            {teams.length > 0 && !confirmRegenerate ? (
              <Button variant="secondary" onClick={() => setConfirmRegenerate(true)}>
                Remontar times
              </Button>
            ) : (
              <Button isLoading={generate.isPending} onClick={run}>
                {teams.length > 0 ? 'Confirmar: refazer os times' : 'Montar times'}
              </Button>
            )}
          </div>
          {confirmRegenerate && (
            <Alert tone="warning">
              Os times atuais serão substituídos. A mudança fica no histórico.
            </Alert>
          )}
          {generate.isError && <Alert tone="error">{generate.error.message}</Alert>}
        </div>
      )}

      {teams.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {teams.map((team) => {
            const members = eligible.filter((p) => p.team_id === team.id);
            return (
              <section
                key={team.id}
                aria-label={team.name}
                className="rounded-xl border border-border p-4"
                style={{ borderTopColor: team.color, borderTopWidth: 4 }}
              >
                <h3 className="font-bold">
                  {team.name}{' '}
                  <span className="text-sm text-text-secondary">({members.length})</span>
                </h3>
                <ul className="mt-2 flex flex-col gap-1.5">
                  {members.length === 0 && (
                    <li className="text-sm text-text-secondary">Nenhum jogador.</li>
                  )}
                  {members.map((member) => (
                    <li
                      key={member.user_id}
                      className="flex items-center justify-between gap-2 text-sm"
                    >
                      <span className="truncate">{member.display_name}</span>
                      {isOrganizer && editable && (
                        <TeamSelect
                          teams={teams}
                          value={member.team_id}
                          label={`Time de ${member.display_name}`}
                          disabled={assign.isPending}
                          onChange={(teamId) => assign.mutate({ userId: member.user_id, teamId })}
                        />
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}

      {teams.length > 0 && unassigned.length > 0 && (
        <div className="rounded-xl border border-dashed border-border p-4">
          <h3 className="text-sm font-bold">Sem time ({unassigned.length})</h3>
          <ul className="mt-2 flex flex-col gap-1.5">
            {unassigned.map((player) => (
              <li key={player.user_id} className="flex items-center justify-between gap-2 text-sm">
                <span className="truncate">{player.display_name}</span>
                {isOrganizer && editable && (
                  <TeamSelect
                    teams={teams}
                    value={null}
                    label={`Time de ${player.display_name}`}
                    disabled={assign.isPending}
                    onChange={(teamId) => assign.mutate({ userId: player.user_id, teamId })}
                  />
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      {assign.isError && <Alert tone="error">{assign.error.message}</Alert>}
    </Card>
  );
}

function TeamSelect({
  teams,
  value,
  label,
  disabled,
  onChange,
}: {
  teams: Team[];
  value: string | null;
  label: string;
  disabled: boolean;
  onChange: (teamId: string | null) => void;
}) {
  return (
    <select
      aria-label={label}
      value={value ?? ''}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value || null)}
      className="rounded-lg border border-border bg-background px-2 py-1 text-xs text-text-primary"
    >
      <option value="">Sem time</option>
      {teams.map((team) => (
        <option key={team.id} value={team.id}>
          {team.name}
        </option>
      ))}
    </select>
  );
}

// ---------------------------------------------------------------------------
// Seção completa
// ---------------------------------------------------------------------------
export function RosterSection({
  match,
  inviteToken,
}: {
  match: MatchListing;
  inviteToken?: string | undefined;
}) {
  const { user } = useAuth();
  const [now] = useState(() => Date.now());
  const loggedIn = Boolean(user);
  const isOrganizer = user?.id === match.organizer_id;
  const open = isOpen(match, now);
  const editable = match.status === 'scheduled';

  const participants = useParticipants(match.id, loggedIn);
  const teams = useTeams(match.id, loggedIn);
  useRosterRealtime(match.id, loggedIn);

  const list = participants.data ?? [];
  const playing = list.filter((p) => p.status !== 'waitlisted');
  const waitlist = list.filter((p) => p.status === 'waitlisted');

  return (
    <div className="flex flex-col gap-6">
      <Card className="flex flex-col gap-4">
        <h2 className="text-lg font-bold">Presença</h2>
        <SpotsBar match={match} />
        <MyRegistration match={match} inviteToken={inviteToken} open={open} />
      </Card>

      {loggedIn && (
        <Card className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold">Jogadores ({playing.length})</h2>
            {participants.isFetching && <Spinner size="sm" />}
          </div>
          {isOrganizer && editable && playing.length > 0 && (
            <p className="text-sm text-text-secondary">
              No dia do jogo, marque quem chegou. Ausentes saem dos times.
            </p>
          )}
          {participants.isPending ? (
            <p className="text-sm text-text-secondary">Carregando lista…</p>
          ) : participants.isError ? (
            <Alert tone="error">{participants.error.message}</Alert>
          ) : playing.length === 0 ? (
            <p className="text-sm text-text-secondary">Ninguém confirmou ainda. Seja o primeiro!</p>
          ) : (
            <ul className="divide-y divide-border">
              {playing.map((p) => (
                <PlayerRow
                  key={p.user_id}
                  participant={p}
                  isOrganizer={isOrganizer}
                  matchId={match.id}
                  editable={editable}
                />
              ))}
            </ul>
          )}
          {waitlist.length > 0 && (
            <>
              <h3 className="mt-2 text-sm font-bold">Lista de espera ({waitlist.length})</h3>
              <ul className="divide-y divide-border">
                {waitlist.map((p) => (
                  <PlayerRow
                    key={p.user_id}
                    participant={p}
                    isOrganizer={isOrganizer}
                    matchId={match.id}
                    editable={editable}
                  />
                ))}
              </ul>
            </>
          )}
        </Card>
      )}

      {loggedIn && teams.data && (teams.data.length > 0 || isOrganizer) && (
        <TeamsBoard
          match={match}
          teams={teams.data}
          participants={list}
          isOrganizer={isOrganizer}
          editable={editable}
        />
      )}
    </div>
  );
}
