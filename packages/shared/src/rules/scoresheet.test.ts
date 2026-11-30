import { describe, expect, it } from 'vitest';
import { formatWinRate, suggestScore, type ScoredEvent } from './scoresheet';

const ev = (
  event_type: ScoredEvent['event_type'],
  team_id: string | null,
  status: ScoredEvent['status'] = 'valid',
): ScoredEvent => ({
  event_type,
  team_id,
  status,
});

describe('suggestScore', () => {
  it('soma gols por time e gol contra para o adversário', () => {
    const events = [
      ev('goal', 'A'),
      ev('goal', 'A'),
      ev('goal', 'B'),
      ev('own_goal', 'B'),
      ev('save', 'A'),
    ];
    expect(suggestScore(events, 'A', 'B')).toEqual({ teamA: 3, teamB: 1 });
  });

  it('ignora lances anulados, sem time ou de outros times', () => {
    const events = [
      ev('goal', 'A', 'voided'),
      ev('goal', null),
      ev('goal', 'C'),
      ev('own_goal', 'A'),
    ];
    expect(suggestScore(events, 'A', 'B')).toEqual({ teamA: 0, teamB: 1 });
  });
});

describe('formatWinRate', () => {
  it('mostra porcentagem ou traço sem amostra', () => {
    expect(formatWinRate(2 / 3)).toBe('67%');
    expect(formatWinRate(null)).toBe('—');
  });
});
