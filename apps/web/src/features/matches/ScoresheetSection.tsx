import {
  MATCH_EVENT_TYPES,
  MATCH_EVENT_TYPE_ICONS,
  MATCH_EVENT_TYPE_LABELS,
  suggestScore,
  type MatchEventType,
} from '@futly/shared';
import type { MatchEvent, MatchListing, MatchResult, Participant, Team } from '@futly/supabase';
import { useState, type FormEvent } from 'react';
import { Alert, Button, Card, Input, Select } from '../../components/ui';
import { useAuth } from '../auth/authContext';
import {
  useFinalizeMatch,
  useMatchEvents,
  useMatchPlayerStats,
  useMatchResult,
  useParticipants,
  useRecordEvent,
  useReopenMatch,
  useTeams,
  useVoidEvent,
} from './queries';

// ---------------------------------------------------------------------------
// Placar
// ---------------------------------------------------------------------------
export function Scoreboard({ result }: { result: MatchResult }) {
  if (!result.has_result) {
    return (
      <Card className="text-center">
        <p className="text-sm font-semibold tracking-widest text-text-secondary uppercase">
          Partida encerrada
        </p>
        <p className="mt-1 text-sm text-text-secondary">Sem placar oficial (não havia 2 times).</p>
      </Card>
    );
  }
  const winner = result.winner_team_id;
  return (
    <Card>
      <p className="text-center text-xs font-semibold tracking-widest text-text-secondary uppercase">
        Resultado final
      </p>
      <div
        className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-4"
        aria-label={`${result.team_a_name} ${result.team_a_score} x ${result.team_b_score} ${result.team_b_name}`}
      >
        <p
          className={`text-right text-lg font-bold ${winner === result.team_a_id ? 'text-primary' : ''}`}
        >
          {result.team_a_name}
        </p>
        <p className="font-display text-4xl font-black tabular-nums">
          {result.team_a_score} <span className="text-text-secondary">x</span> {result.team_b_score}
        </p>
        <p className={`text-lg font-bold ${winner === result.team_b_id ? 'text-primary' : ''}`}>
          {result.team_b_name}
        </p>
      </div>
      {!winner && <p className="mt-2 text-center text-sm text-text-secondary">Empate</p>}
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Lances
// ---------------------------------------------------------------------------
function describe(event: MatchEvent): string {
  if (!event.related_player_name) return event.player_name;
  if (event.event_type === 'goal')
    return `${event.player_name} (assist. ${event.related_player_name})`;
  return `${event.player_name} em ${event.related_player_name}`;
}

function EventRow({
  event,
  teams,
  canVoid,
}: {
  event: MatchEvent;
  teams: Team[];
  canVoid: boolean;
}) {
  const voidEvent = useVoidEvent();
  const [voiding, setVoiding] = useState(false);
  const [reason, setReason] = useState('');
  const team = teams.find((t) => t.id === event.team_id);
  const voided = event.status === 'voided';

  return (
    <li className="py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p
          className={`flex min-w-0 items-center gap-2 text-sm ${voided ? 'line-through opacity-50' : ''}`}
        >
          <span className="w-9 shrink-0 text-right text-xs font-bold text-text-secondary tabular-nums">
            {event.minute !== null ? `${event.minute}'` : ''}
          </span>
          <span aria-hidden>{MATCH_EVENT_TYPE_ICONS[event.event_type]}</span>
          <span className="font-semibold">{MATCH_EVENT_TYPE_LABELS[event.event_type]}</span>
          <span className="truncate">{describe(event)}</span>
          {team && (
            <span
              className="size-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: team.color }}
              title={team.name}
            />
          )}
        </p>
        {canVoid && !voided && !voiding && (
          <Button variant="ghost" className="min-h-8 px-3 text-xs" onClick={() => setVoiding(true)}>
            Anular
          </Button>
        )}
      </div>
      {voided && event.void_reason && (
        <p className="ml-11 text-xs text-text-secondary">Anulado: {event.void_reason}</p>
      )}
      {voiding && (
        <form
          className="mt-2 ml-11 flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            voidEvent.mutate({ eventId: event.id, reason }, { onSuccess: () => setVoiding(false) });
          }}
        >
          <Input
            aria-label="Motivo da anulação"
            placeholder="Motivo (ex.: impedimento)"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="max-w-xs"
          />
          <Button type="submit" variant="danger" isLoading={voidEvent.isPending}>
            Anular lance
          </Button>
          <Button variant="ghost" onClick={() => setVoiding(false)}>
            Voltar
          </Button>
          {voidEvent.isError && (
            <p role="alert" className="w-full text-xs text-danger">
              {voidEvent.error.message}
            </p>
          )}
        </form>
      )}
    </li>
  );
}

function RecordEventForm({ matchId, players }: { matchId: string; players: Participant[] }) {
  const record = useRecordEvent(matchId);
  const [type, setType] = useState<MatchEventType>('goal');
  const [playerId, setPlayerId] = useState('');
  const [relatedId, setRelatedId] = useState('');
  const [minute, setMinute] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const relatedLabel =
    type === 'goal' ? 'Assistência de (opcional)' : type === 'nutmeg' ? 'Em quem (opcional)' : null;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);
    const minuteNumber = minute === '' ? null : Number(minute);
    if (!playerId) return setFormError('Escolha o jogador.');
    if (
      minuteNumber !== null &&
      (!Number.isInteger(minuteNumber) || minuteNumber < 0 || minuteNumber > 300)
    ) {
      return setFormError('Minuto inválido (0 a 300).');
    }
    record.mutate(
      {
        type,
        playerId,
        relatedPlayerId: relatedLabel ? relatedId || null : null,
        minute: minuteNumber,
      },
      {
        onSuccess: () => {
          setPlayerId('');
          setRelatedId('');
          setMinute('');
        },
      },
    );
  };

  return (
    <form
      onSubmit={submit}
      className="flex flex-col gap-3 rounded-xl border border-border bg-background p-4"
    >
      <p className="text-sm font-bold">Registrar lance</p>
      <div className="grid gap-3 sm:grid-cols-[10rem_1fr_1fr_6rem]">
        <Select
          aria-label="Tipo de lance"
          value={type}
          onChange={(e) => setType(e.target.value as MatchEventType)}
        >
          {MATCH_EVENT_TYPES.map((value) => (
            <option key={value} value={value}>
              {MATCH_EVENT_TYPE_ICONS[value]} {MATCH_EVENT_TYPE_LABELS[value]}
            </option>
          ))}
        </Select>
        <Select aria-label="Jogador" value={playerId} onChange={(e) => setPlayerId(e.target.value)}>
          <option value="">Jogador…</option>
          {players.map((p) => (
            <option key={p.user_id} value={p.user_id}>
              {p.display_name}
            </option>
          ))}
        </Select>
        {relatedLabel ? (
          <Select
            aria-label={relatedLabel}
            value={relatedId}
            onChange={(e) => setRelatedId(e.target.value)}
          >
            <option value="">{relatedLabel}</option>
            {players
              .filter((p) => p.user_id !== playerId)
              .map((p) => (
                <option key={p.user_id} value={p.user_id}>
                  {p.display_name}
                </option>
              ))}
          </Select>
        ) : (
          <span />
        )}
        <Input
          aria-label="Minuto (opcional)"
          placeholder="Min."
          inputMode="numeric"
          value={minute}
          onChange={(e) => setMinute(e.target.value)}
        />
      </div>
      {(formError ?? record.error?.message) && (
        <Alert tone="error">{formError ?? record.error?.message}</Alert>
      )}
      <Button type="submit" isLoading={record.isPending} className="self-start">
        Adicionar à súmula
      </Button>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Encerrar e reabrir
// ---------------------------------------------------------------------------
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
  const [teamA, teamB] = twoTeams ? [teams[0]!, teams[1]!] : [null, null];
  const suggested = teamA && teamB ? suggestScore(events, teamA.id, teamB.id) : null;
  const [scoreA, setScoreA] = useState(String(suggested?.teamA ?? 0));
  const [scoreB, setScoreB] = useState(String(suggested?.teamB ?? 0));
  const [confirming, setConfirming] = useState(false);

  const parse = (value: string) => (/^\d{1,2}$/.test(value) ? Number(value) : null);
  const a = parse(scoreA);
  const b = parse(scoreB);
  const valid = !twoTeams || (a !== null && b !== null);

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-background p-4">
      <p className="text-sm font-bold">Encerrar partida</p>
      {twoTeams && teamA && teamB ? (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-sm font-semibold">
              {teamA.name}
              <Input
                aria-label={`Gols do ${teamA.name}`}
                inputMode="numeric"
                value={scoreA}
                onChange={(e) => setScoreA(e.target.value)}
                className="w-16 text-center"
              />
            </label>
            <span className="font-black text-text-secondary">x</span>
            <label className="flex items-center gap-2 text-sm font-semibold">
              <Input
                aria-label={`Gols do ${teamB.name}`}
                inputMode="numeric"
                value={scoreB}
                onChange={(e) => setScoreB(e.target.value)}
                className="w-16 text-center"
              />
              {teamB.name}
            </label>
          </div>
          {suggested && (
            <p className="text-xs text-text-secondary">
              Pela súmula: {suggested.teamA} x {suggested.teamB}. Ajuste se algum gol não foi
              registrado.
            </p>
          )}
        </>
      ) : (
        <p className="text-sm text-text-secondary">
          {teams.length === 0 ? 'Não há times montados' : `Há ${teams.length} times`}: a partida
          será encerrada sem placar. Os lances da súmula contam nas estatísticas.
        </p>
      )}
      {confirming && (
        <Alert tone="warning">
          Depois de encerrar, a súmula fica fechada e as estatísticas são calculadas. Para corrigir,
          será preciso reabrir com um motivo.
        </Alert>
      )}
      {finalize.isError && <Alert tone="error">{finalize.error.message}</Alert>}
      <div className="flex flex-wrap gap-2">
        {confirming ? (
          <>
            <Button
              isLoading={finalize.isPending}
              disabled={!valid}
              onClick={() =>
                finalize.mutate(
                  twoTeams && a !== null && b !== null ? { teamA: a, teamB: b } : null,
                )
              }
            >
              Confirmar e encerrar
            </Button>
            <Button variant="ghost" onClick={() => setConfirming(false)}>
              Voltar
            </Button>
          </>
        ) : (
          <Button disabled={!valid} onClick={() => setConfirming(true)}>
            Encerrar partida
          </Button>
        )}
      </div>
    </div>
  );
}

function ReopenPanel({ matchId }: { matchId: string }) {
  const reopen = useReopenMatch(matchId);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  if (!open) {
    return (
      <Button variant="secondary" className="self-start" onClick={() => setOpen(true)}>
        Reabrir para corrigir
      </Button>
    );
  }
  return (
    <form
      className="flex flex-col gap-2 rounded-xl border border-border bg-background p-4"
      onSubmit={(e) => {
        e.preventDefault();
        reopen.mutate(reason);
      }}
    >
      <label className="text-sm font-semibold" htmlFor="reopen-reason">
        Motivo da correção
      </label>
      <Input
        id="reopen-reason"
        placeholder="Ex.: gol registrado para o jogador errado"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
      />
      <p className="text-xs text-text-secondary">
        O motivo fica no histórico. As estatísticas da partida são recalculadas ao encerrar de novo.
      </p>
      {reopen.isError && <Alert tone="error">{reopen.error.message}</Alert>}
      <div className="flex gap-2">
        <Button type="submit" isLoading={reopen.isPending}>
          Reabrir partida
        </Button>
        <Button variant="ghost" onClick={() => setOpen(false)}>
          Voltar
        </Button>
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Resumo por jogador (depois de encerrada)
// ---------------------------------------------------------------------------
const OUTCOME_LABELS = { win: 'Vitória', draw: 'Empate', loss: 'Derrota' } as const;

function MatchSummary({ matchId, participants }: { matchId: string; participants: Participant[] }) {
  const stats = useMatchPlayerStats(matchId, true);
  if (!stats.data || stats.data.length === 0) return null;
  const name = (id: string) =>
    participants.find((p) => p.user_id === id)?.display_name ?? 'Jogador';
  const rows = [...stats.data].sort((x, y) => y.goals - x.goals || y.assists - x.assists);
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <caption className="mb-2 text-left text-sm font-bold">Resumo dos jogadores</caption>
        <thead className="text-xs text-text-secondary">
          <tr>
            <th className="py-1 text-left font-semibold">Jogador</th>
            <th className="px-2 font-semibold" title="Gols">
              ⚽
            </th>
            <th className="px-2 font-semibold" title="Assistências">
              🅰️
            </th>
            <th className="px-2 font-semibold" title="Defesas">
              🧤
            </th>
            <th className="px-2 font-semibold" title="Canetas">
              🥜
            </th>
            <th className="px-2 text-left font-semibold">Resultado</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((row) => (
            <tr key={row.user_id}>
              <td className="py-1.5">{name(row.user_id)}</td>
              <td className="px-2 text-center tabular-nums">{row.goals}</td>
              <td className="px-2 text-center tabular-nums">{row.assists}</td>
              <td className="px-2 text-center tabular-nums">{row.saves}</td>
              <td className="px-2 text-center tabular-nums">{row.nutmegs}</td>
              <td className="px-2 text-text-secondary">
                {row.outcome ? OUTCOME_LABELS[row.outcome as keyof typeof OUTCOME_LABELS] : '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Seção completa
// ---------------------------------------------------------------------------
export function ScoresheetSection({ match }: { match: MatchListing }) {
  const { user } = useAuth();
  const [now] = useState(() => Date.now());
  const finished = match.status === 'finished';
  const started = new Date(match.starts_at).getTime() <= now;
  const loggedIn = Boolean(user);
  const isOrganizer = user?.id === match.organizer_id;
  const visible = match.status !== 'cancelled' && (started || finished);

  const result = useMatchResult(match.id, visible && finished);
  const events = useMatchEvents(match.id, visible && loggedIn);
  const teams = useTeams(match.id, visible && loggedIn);
  const participants = useParticipants(match.id, visible && loggedIn);

  if (!visible) return null;

  const players = (participants.data ?? []).filter(
    (p) => p.status === 'confirmed' || p.status === 'checked_in',
  );
  const eventList = events.data ?? [];
  const canEdit = isOrganizer && !finished;

  return (
    <div className="flex flex-col gap-6">
      {finished && result.data && <Scoreboard result={result.data} />}

      {loggedIn ? (
        <Card className="flex flex-col gap-4">
          <div>
            <h2 className="text-lg font-bold">Súmula</h2>
            {!finished && (
              <p className="mt-1 text-sm text-text-secondary">
                {isOrganizer
                  ? 'Registre gols, assistências, canetas e defesas. Os lances aparecem para todos na hora.'
                  : 'Os lances aparecem aqui conforme o organizador registra.'}
              </p>
            )}
          </div>
          {events.isError ? (
            <Alert tone="error">{events.error.message}</Alert>
          ) : eventList.length === 0 ? (
            <p className="text-sm text-text-secondary">Nenhum lance registrado.</p>
          ) : (
            <ul className="divide-y divide-border">
              {eventList.map((event) => (
                <EventRow key={event.id} event={event} teams={teams.data ?? []} canVoid={canEdit} />
              ))}
            </ul>
          )}
          {canEdit && <RecordEventForm matchId={match.id} players={players} />}
          {canEdit && teams.data && (
            <FinalizePanel
              key={`${teams.data.length}-${eventList.length}`}
              matchId={match.id}
              teams={teams.data}
              events={eventList}
            />
          )}
          {finished && <MatchSummary matchId={match.id} participants={participants.data ?? []} />}
          {finished && isOrganizer && <ReopenPanel matchId={match.id} />}
        </Card>
      ) : (
        <Alert tone="info">Entre na sua conta para ver a súmula com os lances da partida.</Alert>
      )}
    </div>
  );
}
