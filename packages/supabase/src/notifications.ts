import type { FutlyClient } from './client';
import type { Tables } from './database.types';
import { toDataError } from './errors';

export type Notification = Tables<'notifications'>;

export const NOTIFICATION_TYPES = [
  'promoted_from_waitlist',
  'match_updated',
  'match_cancelled',
  'teams_ready',
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

/** Últimas notificações do usuário logado (RLS: só as próprias). */
export async function listNotifications(client: FutlyClient, limit = 50): Promise<Notification[]> {
  const { data, error } = await client
    .from('notifications')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw toDataError(error);
  return data;
}

export async function countUnreadNotifications(client: FutlyClient): Promise<number> {
  const { count, error } = await client
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .is('read_at', null);
  if (error) throw toDataError(error);
  return count ?? 0;
}

/** Marca como lidas (todas as não lidas, ou só os ids informados). */
export async function markNotificationsRead(client: FutlyClient, ids?: string[]): Promise<void> {
  let query = client
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .is('read_at', null);
  if (ids && ids.length > 0) query = query.in('id', ids);
  const { error } = await query;
  if (error) throw toDataError(error);
}

/** Avisa quando chega notificação nova para o usuário. Retorna a função para encerrar. */
export function subscribeToNotifications(
  client: FutlyClient,
  userId: string,
  onChange: () => void,
): () => void {
  const channel = client
    .channel(`notifications-${userId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` },
      onChange,
    )
    .subscribe();
  return () => {
    void client.removeChannel(channel);
  };
}
