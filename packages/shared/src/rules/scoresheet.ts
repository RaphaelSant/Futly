import type { MatchEventType } from '../constants/match';

export interface ScoredEvent {
  event_type: MatchEventType;
  team_id: string | null;
  status: 'valid' | 'voided';
}

/**
 * Placar sugerido a partir da súmula: gol conta para o time do jogador e gol
 * contra conta para o adversário. Lances anulados ou sem time não contam.
 * É só sugestão: o placar oficial é o que o organizador confirma.
 */
export function suggestScore(
  events: readonly ScoredEvent[],
  teamAId: string,
  teamBId: string,
): { teamA: number; teamB: number } {
  let teamA = 0;
  let teamB = 0;
  for (const event of events) {
    if (event.status !== 'valid' || !event.team_id) continue;
    if (event.event_type === 'goal') {
      if (event.team_id === teamAId) teamA += 1;
      else if (event.team_id === teamBId) teamB += 1;
    } else if (event.event_type === 'own_goal') {
      if (event.team_id === teamAId) teamB += 1;
      else if (event.team_id === teamBId) teamA += 1;
    }
  }
  return { teamA, teamB };
}

/** Aproveitamento formatado ("67%"), ou "—" sem amostra. */
export function formatWinRate(rate: number | null): string {
  return rate === null ? '—' : `${Math.round(rate * 100)}%`;
}
