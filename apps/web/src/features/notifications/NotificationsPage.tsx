import type { Notification } from '@futly/supabase';
import { Link } from 'react-router';
import { Alert, Button, Skeleton } from '../../components/ui';
import { useMarkNotificationsRead, useNotifications } from './queries';

const ICONS: Record<string, string> = {
  promoted_from_waitlist: '✅',
  match_updated: '🕒',
  match_cancelled: '⛔',
  teams_ready: '👕',
};

const when = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

function NotificationItem({
  notification,
  onOpen,
}: {
  notification: Notification;
  onOpen: (id: string) => void;
}) {
  const unread = !notification.read_at;
  const content = (
    <div className="flex items-start gap-3">
      <span aria-hidden className="text-xl leading-none">
        {ICONS[notification.type] ?? '🔔'}
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 text-sm font-bold">
          {notification.title}
          {unread && (
            <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-black text-on-primary">
              NOVA
            </span>
          )}
        </p>
        <p className="mt-0.5 text-sm text-text-secondary">{notification.body}</p>
        <p className="mt-1 text-xs text-text-secondary/80">
          {when.format(new Date(notification.created_at))}
        </p>
      </div>
    </div>
  );
  const className = `block rounded-2xl border p-4 transition-colors ${
    unread ? 'border-primary/50 bg-primary/5' : 'border-border bg-surface'
  }`;

  return notification.match_id ? (
    <Link
      to={`/partidas/${notification.match_id}`}
      onClick={() => unread && onOpen(notification.id)}
      className={`${className} hover:border-primary`}
    >
      {content}
    </Link>
  ) : (
    <div className={className}>{content}</div>
  );
}

export function NotificationsPage() {
  const query = useNotifications();
  const markRead = useMarkNotificationsRead();
  const unreadCount = (query.data ?? []).filter((n) => !n.read_at).length;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-black">Notificações</h1>
          <p className="mt-1 text-sm text-text-secondary">
            Vagas abertas, mudanças de horário, cancelamentos e times definidos.
          </p>
        </div>
        {unreadCount > 0 && (
          <Button
            variant="secondary"
            isLoading={markRead.isPending}
            onClick={() => markRead.mutate(undefined)}
          >
            Marcar todas como lidas
          </Button>
        )}
      </header>

      {markRead.isError && <Alert tone="error">{markRead.error.message}</Alert>}

      {query.isPending ? (
        <div role="status" className="flex flex-col gap-3">
          <span className="sr-only">Carregando notificações…</span>
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      ) : query.isError ? (
        <div className="flex flex-col items-start gap-3">
          <Alert tone="error">{query.error.message}</Alert>
          <Button variant="secondary" onClick={() => void query.refetch()}>
            Tentar novamente
          </Button>
        </div>
      ) : query.data.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-8 text-center">
          <p className="text-lg font-bold">Nenhuma notificação</p>
          <p className="mt-1 text-sm text-text-secondary">
            Quando algo mudar nas suas partidas, você fica sabendo por aqui.
          </p>
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {query.data.map((notification) => (
            <li key={notification.id}>
              <NotificationItem
                notification={notification}
                onOpen={(id) => markRead.mutate([id])}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
