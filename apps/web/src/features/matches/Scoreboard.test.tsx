import type { MatchResult } from '@futly/supabase';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Scoreboard } from './ScoresheetSection';

vi.mock('../../lib/supabase', () => ({ supabase: {} }));

const base: MatchResult = {
  match_id: 'm1',
  team_a_id: 'ta',
  team_b_id: 'tb',
  team_a_name: 'Time A',
  team_b_name: 'Time B',
  team_a_score: 3,
  team_b_score: 1,
  winner_team_id: 'ta',
  has_result: true,
  finalized_by: 'org',
  finalized_at: '2026-12-01T22:00:00Z',
  reopen_count: 0,
};

describe('Scoreboard', () => {
  it('mostra o placar acessível ao leitor de tela', () => {
    render(<Scoreboard result={base} />);
    expect(screen.getByLabelText('Time A 3 x 1 Time B')).toBeInTheDocument();
    expect(screen.queryByText('Empate')).not.toBeInTheDocument();
  });

  it('indica empate', () => {
    render(
      <Scoreboard result={{ ...base, team_a_score: 2, team_b_score: 2, winner_team_id: null }} />,
    );
    expect(screen.getByText('Empate')).toBeInTheDocument();
  });

  it('explica partida encerrada sem placar', () => {
    render(
      <Scoreboard
        result={{
          ...base,
          has_result: false,
          team_a_score: null,
          team_b_score: null,
          winner_team_id: null,
        }}
      />,
    );
    expect(screen.getByText('Sem placar oficial (não havia 2 times).')).toBeInTheDocument();
  });
});
