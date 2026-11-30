import type { MatchWrite, RankingMetric, TeamFormationMethod, VenueCreate } from '@futly/shared';
import {
  finalizeMatch,
  getMatchResult,
  getPlayerHistory,
  getPlayerStats,
  getRankings,
  listMatchEvents,
  listMatchPlayerStats,
  recordMatchEvent,
  reopenMatch,
  subscribeToMatchEvents,
  voidMatchEvent,
  type RankingFilters,
  type RecordEventInput,
  assignTeamMember,
  cancelMatch,
  generateTeams,
  joinMatch,
  leaveMatch,
  listMyRegistrations,
  listParticipants,
  listTeams,
  setParticipantPresence,
  subscribeToMatchRoster,
  type Presence,
  createMatch,
  createVenue,
  getMyProfile,
  getVenue,
  listVenues,
  updateMatch,
  getMatchByInvite,
  getMatchInviteToken,
  getMatchListing,
  listActiveCities,
  listMyOrganizedMatches,
  searchMatches,
  type MatchSearchFilters,
} from '@futly/supabase';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useAuth } from '@/features/auth/AuthProvider';
import { supabase } from '@/lib/supabase';

export const matchKeys = {
  all: ['matches'] as const,
  search: (filters: MatchSearchFilters) => ['matches', 'search', filters] as const,
  detail: (id: string) => ['matches', 'detail', id] as const,
  invite: (token: string) => ['matches', 'invite', token] as const,
  inviteToken: (id: string) => ['matches', 'invite-token', id] as const,
  mine: (userId: string) => ['matches', 'mine', userId] as const,
  cities: ['cities', 'active'] as const,
  venues: (cityId: string | undefined, search: string) => ['venues', cityId, search] as const,
  venue: (id: string) => ['venues', 'detail', id] as const,
  profile: (userId: string) => ['profile', 'me', userId] as const,
  participants: (id: string) => ['matches', 'participants', id] as const,
  teams: (id: string) => ['matches', 'teams', id] as const,
  registrations: (userId: string) => ['matches', 'registrations', userId] as const,
  events: (id: string) => ['matches', 'events', id] as const,
  result: (id: string) => ['matches', 'result', id] as const,
  matchStats: (id: string) => ['matches', 'match-stats', id] as const,
  playerStats: (userId: string) => ['matches', 'player-stats', userId] as const,
  playerHistory: (userId: string) => ['matches', 'player-history', userId] as const,
  rankings: (metric: RankingMetric, filters: RankingFilters) =>
    ['matches', 'rankings', metric, filters] as const,
};

export function useMyProfile() {
  const { session } = useAuth();
  const userId = session?.user.id ?? '';
  return useQuery({
    queryKey: matchKeys.profile(userId),
    queryFn: () => getMyProfile(supabase, userId),
    enabled: Boolean(userId),
  });
}

export function useVenues(cityId: string | undefined, search: string) {
  return useQuery({
    queryKey: matchKeys.venues(cityId, search),
    queryFn: () => listVenues(supabase, { cityId, search }),
    enabled: Boolean(cityId),
    placeholderData: keepPreviousData,
  });
}

export function useVenue(venueId: string | undefined) {
  return useQuery({
    queryKey: matchKeys.venue(venueId ?? ''),
    queryFn: () => getVenue(supabase, venueId ?? ''),
    enabled: Boolean(venueId),
  });
}

export function useCreateVenue() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (venue: VenueCreate) => createVenue(supabase, venue),
    onSuccess: (venue) => {
      queryClient.setQueryData(matchKeys.venue(venue.id), venue);
      void queryClient.invalidateQueries({ queryKey: ['venues'] });
    },
  });
}

export function useSaveMatch(matchId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (match: MatchWrite) =>
      matchId ? updateMatch(supabase, matchId, match) : createMatch(supabase, match),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: matchKeys.all });
    },
  });
}

export function useCities() {
  return useQuery({
    queryKey: matchKeys.cities,
    queryFn: () => listActiveCities(supabase),
    staleTime: 60 * 60 * 1000,
  });
}

export function useMatchSearch(filters: MatchSearchFilters) {
  return useQuery({
    queryKey: matchKeys.search(filters),
    queryFn: () => searchMatches(supabase, filters),
    placeholderData: keepPreviousData,
  });
}

export function useMatch(matchId: string) {
  return useQuery({
    queryKey: matchKeys.detail(matchId),
    queryFn: () => getMatchListing(supabase, matchId),
  });
}

export function useMatchByInvite(token: string) {
  return useQuery({
    queryKey: matchKeys.invite(token),
    queryFn: () => getMatchByInvite(supabase, token),
  });
}

export function useInviteToken(matchId: string, enabled: boolean) {
  return useQuery({
    queryKey: matchKeys.inviteToken(matchId),
    queryFn: () => getMatchInviteToken(supabase, matchId),
    enabled,
    staleTime: Infinity,
  });
}

export function useMyOrganizedMatches() {
  const { session } = useAuth();
  const userId = session?.user.id ?? '';
  return useQuery({
    queryKey: matchKeys.mine(userId),
    queryFn: () => listMyOrganizedMatches(supabase, userId),
    enabled: Boolean(userId),
  });
}

export function useCancelMatch(matchId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => cancelMatch(supabase, matchId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: matchKeys.all });
    },
  });
}

// ---------------------------------------------------------------------------
// Inscrições, presença e times (Etapa 3)
// ---------------------------------------------------------------------------
export function useParticipants(matchId: string, enabled: boolean) {
  return useQuery({
    queryKey: matchKeys.participants(matchId),
    queryFn: () => listParticipants(supabase, matchId),
    enabled,
  });
}

export function useTeams(matchId: string, enabled: boolean) {
  return useQuery({
    queryKey: matchKeys.teams(matchId),
    queryFn: () => listTeams(supabase, matchId),
    enabled,
  });
}

export function useMyRegistrations() {
  const { session } = useAuth();
  const userId = session?.user.id ?? '';
  return useQuery({
    queryKey: matchKeys.registrations(userId),
    queryFn: () => listMyRegistrations(supabase, userId),
    enabled: Boolean(userId),
  });
}

/** Atualiza lista e times em tempo real enquanto a tela da partida está aberta. */
export function useRosterRealtime(matchId: string, enabled: boolean) {
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!enabled) return;
    return subscribeToMatchRoster(supabase, matchId, () => {
      void queryClient.invalidateQueries({ queryKey: matchKeys.all });
    });
  }, [enabled, matchId, queryClient]);
}

function useMatchMutation<TArgs>(fn: (args: TArgs) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: matchKeys.all });
    },
  });
}

export function useJoinMatch(matchId: string, inviteToken?: string) {
  return useMatchMutation(() => joinMatch(supabase, matchId, inviteToken));
}

export function useLeaveMatch(matchId: string) {
  return useMatchMutation(() => leaveMatch(supabase, matchId));
}

export function useSetPresence(matchId: string) {
  return useMatchMutation(({ userId, presence }: { userId: string; presence: Presence }) =>
    setParticipantPresence(supabase, matchId, userId, presence),
  );
}

export function useGenerateTeams(matchId: string) {
  return useMatchMutation(
    ({ teamCount, method }: { teamCount: number; method: TeamFormationMethod }) =>
      generateTeams(supabase, matchId, teamCount, method),
  );
}

export function useAssignTeamMember(matchId: string) {
  return useMatchMutation(({ userId, teamId }: { userId: string; teamId: string | null }) =>
    assignTeamMember(supabase, matchId, userId, teamId),
  );
}

// ---------------------------------------------------------------------------
// Súmula, resultado, estatísticas e rankings (Etapa 4)
// ---------------------------------------------------------------------------
export function useMatchEvents(matchId: string, enabled: boolean) {
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!enabled) return;
    return subscribeToMatchEvents(supabase, matchId, () => {
      void queryClient.invalidateQueries({ queryKey: matchKeys.events(matchId) });
    });
  }, [enabled, matchId, queryClient]);
  return useQuery({
    queryKey: matchKeys.events(matchId),
    queryFn: () => listMatchEvents(supabase, matchId),
    enabled,
  });
}

export function useMatchResult(matchId: string, enabled: boolean) {
  return useQuery({
    queryKey: matchKeys.result(matchId),
    queryFn: () => getMatchResult(supabase, matchId),
    enabled,
  });
}

export function useMatchPlayerStats(matchId: string, enabled: boolean) {
  return useQuery({
    queryKey: matchKeys.matchStats(matchId),
    queryFn: () => listMatchPlayerStats(supabase, matchId),
    enabled,
  });
}

export function useRecordEvent(matchId: string) {
  return useMatchMutation((input: RecordEventInput) => recordMatchEvent(supabase, matchId, input));
}

export function useVoidEvent() {
  return useMatchMutation(({ eventId, reason }: { eventId: string; reason: string }) =>
    voidMatchEvent(supabase, eventId, reason),
  );
}

export function useFinalizeMatch(matchId: string) {
  return useMatchMutation((score: { teamA: number; teamB: number } | null) =>
    finalizeMatch(supabase, matchId, score),
  );
}

export function useReopenMatch(matchId: string) {
  return useMatchMutation((reason: string) => reopenMatch(supabase, matchId, reason));
}

export function usePlayerStats(userId: string | undefined) {
  return useQuery({
    queryKey: matchKeys.playerStats(userId ?? ''),
    queryFn: () => getPlayerStats(supabase, userId ?? ''),
    enabled: Boolean(userId),
  });
}

export function usePlayerHistory(userId: string | undefined) {
  return useQuery({
    queryKey: matchKeys.playerHistory(userId ?? ''),
    queryFn: () => getPlayerHistory(supabase, userId ?? ''),
    enabled: Boolean(userId),
  });
}

export function useRankings(metric: RankingMetric, filters: RankingFilters) {
  return useQuery({
    queryKey: matchKeys.rankings(metric, filters),
    queryFn: () => getRankings(supabase, metric, filters),
    placeholderData: keepPreviousData,
  });
}
