/**
 * Regras puras de estatística (seção 12 da especificação).
 * Pontos: vitória = 3, empate = 1, derrota = 0.
 */
export const POINTS_PER_RESULT = { win: 3, draw: 1, loss: 0 } as const;

export type MatchOutcome = keyof typeof POINTS_PER_RESULT;

export interface OutcomeTotals {
  wins: number;
  draws: number;
  losses: number;
}

function assertNonNegativeInteger(value: number, name: string): void {
  if (!Number.isInteger(value) || value < 0) {
    throw new RangeError(`${name} deve ser um inteiro não negativo.`);
  }
}

function assertTotals(totals: OutcomeTotals): void {
  assertNonNegativeInteger(totals.wins, 'wins');
  assertNonNegativeInteger(totals.draws, 'draws');
  assertNonNegativeInteger(totals.losses, 'losses');
}

export function matchesPlayed(totals: OutcomeTotals): number {
  assertTotals(totals);
  return totals.wins + totals.draws + totals.losses;
}

export function pointsEarned(totals: OutcomeTotals): number {
  assertTotals(totals);
  return (
    totals.wins * POINTS_PER_RESULT.win +
    totals.draws * POINTS_PER_RESULT.draw +
    totals.losses * POINTS_PER_RESULT.loss
  );
}

/**
 * Aproveitamento = pontos conquistados / pontos possíveis, de 0 a 1.
 * Retorna `null` quando não há partidas, para não exibir um 0% enganoso.
 */
export function winRate(totals: OutcomeTotals): number | null {
  const played = matchesPlayed(totals);
  if (played === 0) return null;
  return pointsEarned(totals) / (played * POINTS_PER_RESULT.win);
}

/** Média de um total por partida disputada; `null` sem amostra. */
export function perMatchAverage(total: number, played: number): number | null {
  assertNonNegativeInteger(total, 'total');
  assertNonNegativeInteger(played, 'played');
  if (played === 0) return null;
  return total / played;
}
