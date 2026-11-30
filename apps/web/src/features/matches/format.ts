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

/** "qui., 3 de dez. · 19:00–20:30" */
export function formatMatchWhen(startsAt: string, endsAt: string): string {
  const start = new Date(startsAt);
  return `${dayFormatter.format(start)} · ${formatTimeRange(startsAt, endsAt)}`;
}

export function formatMatchDay(startsAt: string): string {
  const text = longDayFormatter.format(new Date(startsAt));
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function formatTimeRange(startsAt: string, endsAt: string): string {
  return `${timeFormatter.format(new Date(startsAt))}–${timeFormatter.format(new Date(endsAt))}`;
}

export function matchPath(matchId: string): string {
  return `/partidas/${matchId}`;
}
