import {
  countUnreadNotifications,
  listNotifications,
  markNotificationsRead,
  subscribeToNotifications,
} from '@futly/supabase';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useAuth } from '@/features/auth/AuthProvider';
import { supabase } from '@/lib/supabase';

export const notificationKeys = {
  all: (userId: string) => ['notifications', userId] as const,
  list: (userId: string) => ['notifications', userId, 'list'] as const,
  unread: (userId: string) => ['notifications', userId, 'unread'] as const,
};

/** Contador da aba Avisos, em tempo real enquanto o app está aberto. */
export function useUnreadNotifications() {
  const { session } = useAuth();
  const userId = session?.user.id ?? '';
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!userId) return;
    return subscribeToNotifications(supabase, userId, () => {
      void queryClient.invalidateQueries({ queryKey: notificationKeys.all(userId) });
      void queryClient.invalidateQueries({ queryKey: ['matches'] });
    });
  }, [userId, queryClient]);

  return useQuery({
    queryKey: notificationKeys.unread(userId),
    queryFn: () => countUnreadNotifications(supabase),
    enabled: Boolean(userId),
  });
}

export function useNotifications() {
  const { session } = useAuth();
  const userId = session?.user.id ?? '';
  return useQuery({
    queryKey: notificationKeys.list(userId),
    queryFn: () => listNotifications(supabase),
    enabled: Boolean(userId),
  });
}

export function useMarkNotificationsRead() {
  const { session } = useAuth();
  const userId = session?.user.id ?? '';
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ids?: string[]) => markNotificationsRead(supabase, ids),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: notificationKeys.all(userId) });
    },
  });
}
