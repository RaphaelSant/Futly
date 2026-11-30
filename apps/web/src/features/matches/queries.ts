import type { MatchWrite, VenueCreate } from '@futly/shared';
import {
  cancelMatch,
  createMatch,
  createVenue,
  getMatchByInvite,
  getMatchInviteToken,
  getMatchListing,
  getVenue,
  listMyOrganizedMatches,
  listVenues,
  searchMatches,
  updateMatch,
  type MatchSearchFilters,
} from '@futly/supabase';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../auth/authContext';

export const matchKeys = {
  all: ['matches'] as const,
  search: (filters: MatchSearchFilters) => ['matches', 'search', filters] as const,
  detail: (id: string) => ['matches', 'detail', id] as const,
  invite: (token: string) => ['matches', 'invite', token] as const,
  inviteToken: (id: string) => ['matches', 'invite-token', id] as const,
  mine: (userId: string) => ['matches', 'mine', userId] as const,
  venues: (cityId: string | undefined, search: string) => ['venues', cityId, search] as const,
  venue: (id: string) => ['venues', 'detail', id] as const,
};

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
  const { user } = useAuth();
  const userId = user?.id ?? '';
  return useQuery({
    queryKey: matchKeys.mine(userId),
    queryFn: () => listMyOrganizedMatches(supabase, userId),
    enabled: Boolean(user),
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

export function useCancelMatch(matchId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => cancelMatch(supabase, matchId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: matchKeys.all });
    },
  });
}
