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
import { useSearchParams } from 'react-router';
import { Alert, Button, Field, Select, Skeleton } from '../../components/ui';
import { useAuth } from '../auth/authContext';
import { useCities } from '../profile/queries';
import { useRankings } from './queries';

const PERIODS = {
  all: 'Desde o início',
  month: 'Últimos 30 dias',
  year: 'Últimos 12 meses',
} as const;
type Period = keyof typeof PERIODS;

function isOneOf<T extends string>(values: readonly T[], value: string | null): value is T {
  return value !== null && (values as readonly string[]).includes(value);
}

function periodStart(period: Period, now: number): string | undefined {
  if (period === 'all') return undefined;
  const start = new Date(now);
  if (period === 'month') start.setDate(start.getDate() - 30);
  else start.setFullYear(start.getFullYear() - 1);
  return start.toISOString();
}

export function RankingsPage() {
  const { user } = useAuth();
  const cities = useCities();
  const [params, setParams] = useSearchParams();
  const [now] = useState(() => Date.now());

  const metricParam = params.get('tipo');
  const metric: RankingMetric = isOneOf(RANKING_METRICS, metricParam) ? metricParam : 'goals';
  const cityId = params.get('cidade') ?? '';
  const modalityParam = params.get('modalidade');
  const modality: MatchModality | '' = isOneOf(MATCH_MODALITIES, modalityParam)
    ? modalityParam
    : '';
  const periodParam = params.get('periodo');
  const period: Period = periodParam && periodParam in PERIODS ? (periodParam as Period) : 'all';

  const filters = useMemo<RankingFilters>(
    () => ({
      cityId: cityId || undefined,
      modality: modality || undefined,
      from: periodStart(period, now),
      minMatches: MIN_MATCHES_FOR_WIN_RATE,
    }),
    [cityId, modality, period, now],
  );
  const rankings = useRankings(metric, filters);

  const setParam = (key: string, value: string) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true },
    );

  const format = (value: number) =>
    metric === 'win_rate' ? formatWinRate(value) : value.toLocaleString('pt-BR');

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="font-display text-3xl font-black">Rankings</h1>
        <p className="mt-1 text-sm text-text-secondary">
          Partidas públicas encerradas em Rondônia. Só aparecem jogadores com perfil visível para
          você.
        </p>
      </header>

      <div role="tablist" aria-label="Ranking" className="flex flex-wrap gap-2">
        {RANKING_METRICS.map((value) => (
          <button
            key={value}
            role="tab"
            aria-selected={metric === value}
            onClick={() => setParam('tipo', value === 'goals' ? '' : value)}
            className={`min-h-10 rounded-full border px-4 text-sm font-bold transition-colors ${
              metric === value
                ? 'border-primary bg-primary/10 text-primary'
                : 'border-border text-text-secondary hover:text-text-primary'
            }`}
          >
            {RANKING_METRIC_LABELS[value]}
          </button>
        ))}
      </div>

      <section
        aria-label="Filtros"
        className="grid gap-4 rounded-2xl border border-border bg-surface p-4 sm:grid-cols-3"
      >
        <Field label="Cidade">
          {({ id }) => (
            <Select id={id} value={cityId} onChange={(e) => setParam('cidade', e.target.value)}>
              <option value="">Todas de Rondônia</option>
              {cities.data?.map((city) => (
                <option key={city.id} value={city.id}>
                  {city.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Modalidade">
          {({ id }) => (
            <Select
              id={id}
              value={modality}
              onChange={(e) => setParam('modalidade', e.target.value)}
            >
              <option value="">Todas</option>
              {MATCH_MODALITIES.map((value) => (
                <option key={value} value={value}>
                  {MATCH_MODALITY_LABELS[value]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Período">
          {({ id }) => (
            <Select id={id} value={period} onChange={(e) => setParam('periodo', e.target.value)}>
              {Object.entries(PERIODS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </section>

      {metric === 'win_rate' && (
        <p className="-mt-2 text-sm text-text-secondary">
          Aproveitamento = pontos ganhos ÷ pontos possíveis (vitória 3, empate 1). Mínimo de{' '}
          {MIN_MATCHES_FOR_WIN_RATE} partidas com placar.
        </p>
      )}

      {rankings.isPending ? (
        <div role="status" className="flex flex-col gap-2">
          <span className="sr-only">Carregando ranking…</span>
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      ) : rankings.isError ? (
        <div className="flex flex-col items-start gap-3">
          <Alert tone="error">{rankings.error.message}</Alert>
          <Button variant="secondary" onClick={() => void rankings.refetch()}>
            Tentar novamente
          </Button>
        </div>
      ) : rankings.data.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-8 text-center">
          <p className="text-lg font-bold">Ninguém no ranking ainda</p>
          <p className="mt-1 text-sm text-text-secondary">
            O ranking aparece quando houver partidas públicas encerradas com súmula.
          </p>
        </div>
      ) : (
        <ol className="flex flex-col divide-y divide-border rounded-2xl border border-border bg-surface">
          {rankings.data.map((entry, index) => (
            <li
              key={entry.user_id}
              className={`flex items-center gap-4 px-4 py-3 ${entry.user_id === user?.id ? 'bg-primary/5' : ''}`}
            >
              <span
                className={`w-8 text-center font-display text-lg font-black ${index < 3 ? 'text-primary' : 'text-text-secondary'}`}
              >
                {index + 1}º
              </span>
              <span className="min-w-0 flex-1 truncate font-semibold">
                {entry.display_name}
                {entry.user_id === user?.id && <span className="text-text-secondary"> (você)</span>}
              </span>
              <span className="text-xs text-text-secondary">
                {entry.matches_played} {entry.matches_played === 1 ? 'partida' : 'partidas'}
              </span>
              <span className="w-16 text-right font-display text-xl font-black tabular-nums">
                {format(entry.value)}
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
