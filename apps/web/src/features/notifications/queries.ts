import {
  countUnreadNotifications,
  listNotifications,
  markNotificationsRead,
  subscribeToNotifications,
} from '@futly/supabase';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../auth/authContext';

export const notificationKeys = {
  all: (userId: string) => ['notifications', userId] as const,
  list: (userId: string) => ['notifications', userId, 'list'] as const,
  unread: (userId: string) => ['notifications', userId, 'unread'] as const,
};

/** Contador do sino. Atualiza em tempo real quando chega notificação nova. */
export function useUnreadNotifications() {
  const { user } = useAuth();
  const userId = user?.id ?? '';
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!userId) return;
    return subscribeToNotifications(supabase, userId, () => {
      void queryClient.invalidateQueries({ queryKey: notificationKeys.all(userId) });
      // Avisos costumam vir de mudanças na partida: atualiza listas também.
      void queryClient.invalidateQueries({ queryKey: ['matches'] });
    });
  }, [userId, queryClient]);

  return useQuery({
    queryKey: notificationKeys.unread(userId),
    queryFn: () => countUnreadNotifications(supabase),
    enabled: Boolean(userId),
    refetchInterval: 5 * 60_000,
  });
}

export function useNotifications() {
  const { user } = useAuth();
  const userId = user?.id ?? '';
  return useQuery({
    queryKey: notificationKeys.list(userId),
    queryFn: () => listNotifications(supabase),
    enabled: Boolean(userId),
  });
}

export function useMarkNotificationsRead() {
  const { user } = useAuth();
  const userId = user?.id ?? '';
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ids?: string[]) => markNotificationsRead(supabase, ids),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: notificationKeys.all(userId) });
    },
  });
}
