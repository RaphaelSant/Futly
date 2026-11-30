import { formatWinRate, perMatchAverage, winRate } from '@futly/shared';
import { Link } from 'react-router';
import { Alert, Card, Skeleton } from '../../components/ui';
import { usePlayerHistory, usePlayerStats } from './queries';

const OUTCOME = {
  win: { label: 'V', className: 'bg-primary text-on-primary', title: 'Vitória' },
  draw: { label: 'E', className: 'bg-surface-raised text-text-primary', title: 'Empate' },
  loss: { label: 'D', className: 'bg-danger/80 text-white', title: 'Derrota' },
} as const;

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-border bg-background p-3">
      <dt className="text-xs font-semibold tracking-wide text-text-secondary uppercase">{label}</dt>
      <dd className="mt-1 font-display text-2xl font-black tabular-nums">{value}</dd>
      {hint && <p className="text-[11px] text-text-secondary">{hint}</p>}
    </div>
  );
}

/** Estatísticas e histórico (derivados de partidas encerradas, nunca do cliente). */
export function PlayerStatsCard({ userId }: { userId: string }) {
  const stats = usePlayerStats(userId);
  const history = usePlayerHistory(userId);

  if (stats.isPending) return <Skeleton className="h-56 w-full" />;
  if (stats.isError) return <Alert tone="error">{stats.error.message}</Alert>;

  const s = stats.data;
  const rate = winRate({ wins: s.wins, draws: s.draws, losses: s.losses });
  const goalsAvg = perMatchAverage(s.goals, s.matches_played);

  return (
    <Card className="flex flex-col gap-5">
      <div>
        <h2 className="text-lg font-bold">Estatísticas</h2>
        <p className="mt-1 text-sm text-text-secondary">
          {s.matches_played === 0
            ? 'Suas estatísticas aparecem depois da primeira partida encerrada com súmula.'
            : `Amostra: ${s.matches_played} ${s.matches_played === 1 ? 'partida' : 'partidas'} (${s.matches_with_result} com placar).`}
        </p>
      </div>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Partidas" value={String(s.matches_played)} />
        <Stat
          label="Gols"
          value={String(s.goals)}
          hint={
            goalsAvg === null ? undefined : `${goalsAvg.toFixed(2).replace('.', ',')} por partida`
          }
        />
        <Stat label="Assistências" value={String(s.assists)} />
        <Stat
          label="Aproveitamento"
          value={formatWinRate(rate)}
          hint={`${s.wins}V · ${s.draws}E · ${s.losses}D`}
        />
        <Stat label="Defesas" value={String(s.saves)} />
        <Stat label="Canetas" value={String(s.nutmegs)} />
        <Stat label="Canetas sofridas" value={String(s.nutmegs_suffered)} />
        <Stat label="Gols contra" value={String(s.own_goals)} />
      </dl>

      {history.data && history.data.length > 0 && (
        <div>
          <h3 className="text-sm font-bold">Últimas partidas</h3>
          <ul className="mt-2 divide-y divide-border">
            {history.data.map((h) => {
              const outcome = h.outcome ? OUTCOME[h.outcome] : null;
              return (
                <li key={h.match_id} className="flex items-center gap-3 py-2 text-sm">
                  <span
                    title={outcome?.title ?? 'Sem placar'}
                    className={`flex size-7 shrink-0 items-center justify-center rounded-md text-xs font-black ${outcome?.className ?? 'border border-border text-text-secondary'}`}
                  >
                    {outcome?.label ?? '–'}
                  </span>
                  <Link
                    to={`/partidas/${h.match_id}`}
                    className="min-w-0 flex-1 truncate font-semibold hover:text-primary"
                  >
                    {h.title}
                  </Link>
                  {h.team_a_score !== null && h.team_b_score !== null && (
                    <span className="text-xs text-text-secondary tabular-nums">
                      {h.team_a_score} x {h.team_b_score}
                    </span>
                  )}
                  <span className="w-16 text-right text-xs text-text-secondary">
                    {h.goals > 0 ? `⚽ ${h.goals}` : ''} {h.assists > 0 ? `🅰️ ${h.assists}` : ''}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </Card>
  );
}
