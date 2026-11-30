import type { RegistrationStatus, TeamFormationMethod } from '@futly/shared';
import type { FutlyClient } from './client';
import type { Tables } from './database.types';
import { FutlyDataError, toDataError } from './errors';
import { toListings, type MatchListing } from './matches';

export type Team = Tables<'teams'>;

export interface Participant {
  match_id: string;
  user_id: string;
  display_name: string;
  status: RegistrationStatus;
  registered_at: string;
  confirmed_at: string | null;
  waitlisted_at: string | null;
  check_in_at: string | null;
  waitlist_position: number | null;
  team_id: string | null;
}

export interface JoinResult {
  status: RegistrationStatus;
  /** Posição na lista de espera (null se confirmado). */
  waitlistPosition: number | null;
}

// ---------------------------------------------------------------------------
// Jogador
// ---------------------------------------------------------------------------

/** Entra na partida (vaga ou lista de espera). Idempotente. */
export async function joinMatch(
  client: FutlyClient,
  matchId: string,
  inviteToken?: string,
): Promise<JoinResult> {
  const { data, error } = await client.rpc('join_match', {
    _match_id: matchId,
    ...(inviteToken ? { _invite_token: inviteToken } : {}),
  });
  if (error) throw toDataError(error);
  const row = data[0];
  if (!row) throw new FutlyDataError('Não foi possível confirmar sua inscrição. Tente novamente.');
  return { status: row.result_status, waitlistPosition: row.waitlist_position ?? null };
}

/** Sai da partida. Se ocupava vaga, o primeiro da lista de espera é promovido. */
export async function leaveMatch(client: FutlyClient, matchId: string): Promise<void> {
  const { error } = await client.rpc('leave_match', { _match_id: matchId });
  if (error) throw toDataError(error);
}

/** Partidas em que o usuário está inscrito (exceto desistências), mais recentes primeiro. */
export async function listMyRegistrations(
  client: FutlyClient,
  userId: string,
): Promise<MatchListing[]> {
  const { data: rows, error } = await client
    .from('match_participants')
    .select('match_id')
    .eq('user_id', userId)
    .neq('status', 'cancelled')
    .limit(100);
  if (error) throw toDataError(error);
  const ids = rows.map((r) => r.match_id);
  if (ids.length === 0) return [];
  const { data, error: listError } = await client
    .from('match_listings')
    .select('*')
    .in('id', ids)
    .order('starts_at', { ascending: false });
  if (listError) throw toDataError(listError);
  return toListings(data);
}

// ---------------------------------------------------------------------------
// Lista de presença e times (leitura: usuários logados que veem a partida)
// ---------------------------------------------------------------------------
export async function listParticipants(
  client: FutlyClient,
  matchId: string,
): Promise<Participant[]> {
  const { data, error } = await client
    .from('match_participant_listings')
    .select('*')
    .eq('match_id', matchId)
    .order('confirmed_at', { ascending: true, nullsFirst: false })
    .order('waitlisted_at', { ascending: true, nullsFirst: false });
  if (error) throw toDataError(error);
  return data.flatMap((row) =>
    row.match_id && row.user_id && row.status && row.registered_at
      ? [
          {
            match_id: row.match_id,
            user_id: row.user_id,
            display_name: row.display_name ?? 'Jogador',
            status: row.status,
            registered_at: row.registered_at,
            confirmed_at: row.confirmed_at,
            waitlisted_at: row.waitlisted_at,
            check_in_at: row.check_in_at,
            waitlist_position: row.waitlist_position,
            team_id: row.team_id,
          },
        ]
      : [],
  );
}

export async function listTeams(client: FutlyClient, matchId: string): Promise<Team[]> {
  const { data, error } = await client
    .from('teams')
    .select('*')
    .eq('match_id', matchId)
    .order('position');
  if (error) throw toDataError(error);
  return data;
}

// ---------------------------------------------------------------------------
// Organizador
// ---------------------------------------------------------------------------
export type Presence = Extract<RegistrationStatus, 'checked_in' | 'no_show' | 'confirmed'>;

/** Check-in: presente, ausente ou desfazer (volta a confirmado). */
export async function setParticipantPresence(
  client: FutlyClient,
  matchId: string,
  userId: string,
  presence: Presence,
): Promise<void> {
  const { error } = await client.rpc('set_participant_presence', {
    _match_id: matchId,
    _user_id: userId,
    _presence: presence,
  });
  if (error) throw toDataError(error);
}

/** Monta os times no servidor (substitui os anteriores). */
export async function generateTeams(
  client: FutlyClient,
  matchId: string,
  teamCount: number,
  method?: TeamFormationMethod,
): Promise<void> {
  const { error } = await client.rpc('generate_teams', {
    _match_id: matchId,
    _team_count: teamCount,
    ...(method ? { _method: method } : {}),
  });
  if (error) throw toDataError(error);
}

/** Move um jogador para um time, ou tira de todos com `teamId` nulo. */
export async function assignTeamMember(
  client: FutlyClient,
  matchId: string,
  userId: string,
  teamId: string | null,
): Promise<void> {
  const { error } = await client.rpc('assign_team_member', {
    _match_id: matchId,
    _user_id: userId,
    ...(teamId ? { _team_id: teamId } : {}),
  });
  if (error) throw toDataError(error);
}

// ---------------------------------------------------------------------------
// Tempo real
// ---------------------------------------------------------------------------

/**
 * Avisa quando inscrições ou escalação da partida mudam. O Realtime respeita o
 * RLS: só usuários que podem ver a lista recebem eventos. Chame o retorno ao
 * sair da tela para encerrar a assinatura.
 */
export function subscribeToMatchRoster(
  client: FutlyClient,
  matchId: string,
  onChange: () => void,
): () => void {
  const filter = `match_id=eq.${matchId}`;
  const channel = client
    .channel(`match-roster-${matchId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'match_participants', filter },
      onChange,
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'team_members', filter },
      onChange,
    )
    .subscribe();
  return () => {
    void client.removeChannel(channel);
  };
}
