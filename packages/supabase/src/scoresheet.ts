import type { MatchEventType, MatchModality, RankingMetric } from '@futly/shared';
import type { FutlyClient } from './client';
import type { Tables } from './database.types';
import { toDataError } from './errors';

export type MatchResult = Tables<'match_results'>;
export type PlayerMatchStats = Tables<'player_match_stats'>;

export interface MatchEvent {
  id: string;
  match_id: string;
  event_type: MatchEventType;
  player_id: string;
  player_name: string;
  related_player_id: string | null;
  related_player_name: string | null;
  team_id: string | null;
  minute: number | null;
  status: 'valid' | 'voided';
  void_reason: string | null;
  created_at: string;
}

export interface PlayerStats {
  matches_played: number;
  matches_with_result: number;
  wins: number;
  draws: number;
  losses: number;
  points: number;
  goals: number;
  assists: number;
  own_goals: number;
  nutmegs: number;
  nutmegs_suffered: number;
  saves: number;
}

export type PlayerHistoryEntry = {
  match_id: string;
  title: string;
  starts_at: string;
  modality: MatchModality;
  city_name: string;
  team_name: string | null;
  outcome: 'win' | 'draw' | 'loss' | null;
  team_a_name: string | null;
  team_b_name: string | null;
  team_a_score: number | null;
  team_b_score: number | null;
  goals: number;
  assists: number;
  saves: number;
};

export interface RankingEntry {
  user_id: string;
  display_name: string;
  matches_played: number;
  value: number;
}

// ---------------------------------------------------------------------------
// Súmula
// ---------------------------------------------------------------------------
export async function listMatchEvents(client: FutlyClient, matchId: string): Promise<MatchEvent[]> {
  const { data, error } = await client
    .from('match_event_listings')
    .select('*')
    .eq('match_id', matchId)
    .order('minute', { ascending: true, nullsFirst: false })
    .order('created_at', { ascending: true });
  if (error) throw toDataError(error);
  return data.flatMap((row) =>
    row.id && row.match_id && row.event_type && row.player_id && row.created_at
      ? [
          {
            id: row.id,
            match_id: row.match_id,
            event_type: row.event_type,
            player_id: row.player_id,
            player_name: row.player_name ?? 'Jogador',
            related_player_id: row.related_player_id,
            related_player_name: row.related_player_name,
            team_id: row.team_id,
            minute: row.minute,
            status: row.status === 'voided' ? 'voided' : 'valid',
            void_reason: row.void_reason,
            created_at: row.created_at,
          } satisfies MatchEvent,
        ]
      : [],
  );
}

export interface RecordEventInput {
  type: MatchEventType;
  playerId: string;
  /** Gol: quem deu a assistência. Caneta: quem levou. */
  relatedPlayerId?: string | null | undefined;
  minute?: number | null | undefined;
}

export async function recordMatchEvent(
  client: FutlyClient,
  matchId: string,
  input: RecordEventInput,
): Promise<string> {
  const { data, error } = await client.rpc('record_match_event', {
    _match_id: matchId,
    _event_type: input.type,
    _player_id: input.playerId,
    ...(input.relatedPlayerId ? { _related_player_id: input.relatedPlayerId } : {}),
    ...(input.minute !== null && input.minute !== undefined ? { _minute: input.minute } : {}),
  });
  if (error) throw toDataError(error);
  return data;
}

export async function voidMatchEvent(
  client: FutlyClient,
  eventId: string,
  reason: string,
): Promise<void> {
  const { error } = await client.rpc('void_match_event', { _event_id: eventId, _reason: reason });
  if (error) throw toDataError(error);
}

// ---------------------------------------------------------------------------
// Resultado
// ---------------------------------------------------------------------------
export async function getMatchResult(
  client: FutlyClient,
  matchId: string,
): Promise<MatchResult | null> {
  const { data, error } = await client
    .from('match_results')
    .select('*')
    .eq('match_id', matchId)
    .maybeSingle();
  if (error) throw toDataError(error);
  return data;
}

/** Com 2 times, informe o placar; com outra quantidade, finalize sem placar. */
export async function finalizeMatch(
  client: FutlyClient,
  matchId: string,
  score: { teamA: number; teamB: number } | null,
): Promise<void> {
  const { error } = await client.rpc('finalize_match', {
    _match_id: matchId,
    ...(score ? { _team_a_score: score.teamA, _team_b_score: score.teamB } : {}),
  });
  if (error) throw toDataError(error);
}

export async function reopenMatch(
  client: FutlyClient,
  matchId: string,
  reason: string,
): Promise<void> {
  const { error } = await client.rpc('reopen_match', { _match_id: matchId, _reason: reason });
  if (error) throw toDataError(error);
}

export async function listMatchPlayerStats(
  client: FutlyClient,
  matchId: string,
): Promise<PlayerMatchStats[]> {
  const { data, error } = await client
    .from('player_match_stats')
    .select('*')
    .eq('match_id', matchId);
  if (error) throw toDataError(error);
  return data;
}

// ---------------------------------------------------------------------------
// Estatísticas, histórico e rankings
// ---------------------------------------------------------------------------
export async function getPlayerStats(client: FutlyClient, userId: string): Promise<PlayerStats> {
  const { data, error } = await client.rpc('get_player_stats', { _user_id: userId });
  if (error) throw toDataError(error);
  const row = data[0];
  return (
    row ?? {
      matches_played: 0,
      matches_with_result: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      points: 0,
      goals: 0,
      assists: 0,
      own_goals: 0,
      nutmegs: 0,
      nutmegs_suffered: 0,
      saves: 0,
    }
  );
}

export async function getPlayerHistory(
  client: FutlyClient,
  userId: string,
  limit = 20,
): Promise<PlayerHistoryEntry[]> {
  const { data, error } = await client.rpc('get_player_history', {
    _user_id: userId,
    _limit: limit,
  });
  if (error) throw toDataError(error);
  return data.map((row) => ({
    ...row,
    outcome:
      row.outcome === 'win' || row.outcome === 'draw' || row.outcome === 'loss'
        ? row.outcome
        : null,
  }));
}

export interface RankingFilters {
  cityId?: string | undefined;
  modality?: MatchModality | undefined;
  from?: string | undefined;
  to?: string | undefined;
  minMatches?: number | undefined;
}

export async function getRankings(
  client: FutlyClient,
  metric: RankingMetric,
  filters: RankingFilters = {},
): Promise<RankingEntry[]> {
  const { data, error } = await client.rpc('get_rankings', {
    _metric: metric,
    ...(filters.cityId ? { _city_id: filters.cityId } : {}),
    ...(filters.modality ? { _modality: filters.modality } : {}),
    ...(filters.from ? { _from: filters.from } : {}),
    ...(filters.to ? { _to: filters.to } : {}),
    ...(filters.minMatches ? { _min_matches: filters.minMatches } : {}),
  });
  if (error) throw toDataError(error);
  return data.map((row) => ({ ...row, value: Number(row.value) }));
}

/** Avisa quando a súmula da partida muda (lances novos ou anulados). */
export function subscribeToMatchEvents(
  client: FutlyClient,
  matchId: string,
  onChange: () => void,
): () => void {
  const channel = client
    .channel(`match-events-${matchId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'match_events', filter: `match_id=eq.${matchId}` },
      onChange,
    )
    .subscribe();
  return () => {
    void client.removeChannel(channel);
  };
}
