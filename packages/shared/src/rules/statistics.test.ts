import { describe, expect, it } from 'vitest';
import { matchesPlayed, perMatchAverage, pointsEarned, winRate } from './statistics';

describe('regras de estatística', () => {
  it('soma partidas disputadas', () => {
    expect(matchesPlayed({ wins: 2, draws: 1, losses: 3 })).toBe(6);
  });

  it('calcula pontos com vitória=3, empate=1, derrota=0', () => {
    expect(pointsEarned({ wins: 2, draws: 1, losses: 3 })).toBe(7);
  });

  it('calcula aproveitamento como pontos / pontos possíveis', () => {
    expect(winRate({ wins: 2, draws: 1, losses: 3 })).toBeCloseTo(7 / 18);
    expect(winRate({ wins: 5, draws: 0, losses: 0 })).toBe(1);
    expect(winRate({ wins: 0, draws: 0, losses: 4 })).toBe(0);
  });

  it('retorna null sem partidas disputadas', () => {
    expect(winRate({ wins: 0, draws: 0, losses: 0 })).toBeNull();
    expect(perMatchAverage(0, 0)).toBeNull();
  });

  it('calcula média por partida', () => {
    expect(perMatchAverage(9, 6)).toBe(1.5);
  });

  it('rejeita valores negativos ou fracionários', () => {
    expect(() => winRate({ wins: -1, draws: 0, losses: 0 })).toThrow(RangeError);
    expect(() => perMatchAverage(1.5, 2)).toThrow(RangeError);
  });
});
