export { formatMatchDay, formatMatchWhen, formatTimeRange } from '@futly/shared';

export function matchPath(matchId: string): string {
  return `/partidas/${matchId}`;
}
