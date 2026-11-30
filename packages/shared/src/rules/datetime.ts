const dayFormatter = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
});
const longDayFormatter = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});
const timeFormatter = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' });

export function formatTimeRange(startsAt: string, endsAt: string): string {
  return `${timeFormatter.format(new Date(startsAt))}–${timeFormatter.format(new Date(endsAt))}`;
}

/** "qui., 3 de dez. · 19:00–20:30" */
export function formatMatchWhen(startsAt: string, endsAt: string): string {
  return `${dayFormatter.format(new Date(startsAt))} · ${formatTimeRange(startsAt, endsAt)}`;
}

/** "Quinta-feira, 3 de dezembro de 2026" */
export function formatMatchDay(startsAt: string): string {
  const text = longDayFormatter.format(new Date(startsAt));
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export type MatchPeriod = 'all' | 'today' | 'week' | 'month';

export const MATCH_PERIOD_LABELS: Record<MatchPeriod, string> = {
  all: 'Qualquer data',
  today: 'Hoje',
  week: 'Próximos 7 dias',
  month: 'Próximos 30 dias',
};

/** Fim do período de busca (ISO), ou undefined para "qualquer data". */
export function periodEnd(period: MatchPeriod, now: Date = new Date()): string | undefined {
  if (period === 'all') return undefined;
  const end = new Date(now);
  if (period === 'today') end.setHours(23, 59, 59, 999);
  else end.setDate(end.getDate() + (period === 'week' ? 7 : 30));
  return end.toISOString();
}
