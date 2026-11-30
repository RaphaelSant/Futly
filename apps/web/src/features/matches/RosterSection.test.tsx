import type { MatchListing } from '@futly/supabase';
import type { User } from '@supabase/supabase-js';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue } from '../auth/authContext';
import { RosterSection } from './RosterSection';

const join = vi.fn();
const leave = vi.fn();

const idle = { isPending: false, isError: false, error: null };

vi.mock('./queries', () => ({
  useJoinMatch: () => ({ ...idle, mutate: join }),
  useLeaveMatch: () => ({ ...idle, mutate: leave }),
  useSetPresence: () => ({ ...idle, mutate: vi.fn() }),
  useGenerateTeams: () => ({ ...idle, mutate: vi.fn() }),
  useAssignTeamMember: () => ({ ...idle, mutate: vi.fn() }),
  useParticipants: () => ({ ...idle, isFetching: false, data: [] }),
  useTeams: () => ({ ...idle, data: [] }),
  useRosterRealtime: () => undefined,
}));

const baseMatch: MatchListing = {
  id: 'm1',
  organizer_id: 'org',
  organizer_name: 'Organizador',
  title: 'Pelada',
  description: null,
  modality: 'society',
  starts_at: new Date(Date.now() + 86_400_000).toISOString(),
  ends_at: new Date(Date.now() + 90_000_000).toISOString(),
  capacity: 10,
  skill_level: null,
  price_cents: null,
  currency: 'BRL',
  visibility: 'public',
  status: 'scheduled',
  team_formation_method: 'draw',
  rules: null,
  created_at: '',
  updated_at: '',
  venue_id: 'v1',
  venue_name: 'Arena',
  venue_address: 'Rua 1',
  venue_neighborhood: null,
  venue_latitude: -8.76,
  venue_longitude: -63.9,
  venue_type: 'society',
  city_id: 'c1',
  city_name: 'Porto Velho',
  state_code: 'RO',
  confirmed_count: 3,
  waitlist_count: 0,
  my_status: null,
};

function renderRoster(match: Partial<MatchListing>, userId: string | null) {
  const auth: AuthContextValue = {
    session: null,
    user: userId ? ({ id: userId } as User) : null,
    isLoading: false,
    isPasswordRecovery: false,
    clearPasswordRecovery: () => undefined,
    signOut: async () => undefined,
  };
  render(
    <AuthContext.Provider value={auth}>
      <MemoryRouter>
        <RosterSection match={{ ...baseMatch, ...match }} />
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

describe('RosterSection', () => {
  beforeEach(() => {
    join.mockReset();
    leave.mockReset();
  });

  it('mostra vagas e convida o visitante a entrar', () => {
    renderRoster({}, null);
    expect(screen.getByText('3 de 10 vagas preenchidas')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Entre' })).toHaveAttribute('href', '/entrar');
    expect(screen.queryByRole('button', { name: 'Confirmar presença' })).not.toBeInTheDocument();
  });

  it('confirma presença quando há vaga', async () => {
    renderRoster({}, 'u1');
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar presença' }));
    expect(join).toHaveBeenCalledOnce();
  });

  it('oferece lista de espera quando a partida está lotada', () => {
    renderRoster({ confirmed_count: 10 }, 'u1');
    expect(screen.getByText('Lotada')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Entrar na lista de espera' })).toBeInTheDocument();
  });

  it('pede confirmação antes de desistir', async () => {
    renderRoster({ my_status: 'confirmed' }, 'u1');
    expect(screen.getByText('Você está confirmado nesta partida.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Desistir' }));
    expect(leave).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar desistência' }));
    expect(leave).toHaveBeenCalledOnce();
  });

  it('fecha inscrições depois do início', () => {
    renderRoster({ starts_at: new Date(Date.now() - 60_000).toISOString() }, 'u1');
    expect(screen.queryByRole('button', { name: 'Confirmar presença' })).not.toBeInTheDocument();
    expect(screen.getByText('As inscrições fecharam no início da partida.')).toBeInTheDocument();
  });
});
