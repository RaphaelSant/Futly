import {
  cancelMatch,
  getMatchByInvite,
  getMatchInviteToken,
  getMatchListing,
  listActiveCities,
  listMyOrganizedMatches,
  searchMatches,
  type MatchSearchFilters,
} from '@futly/supabase';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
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
};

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
