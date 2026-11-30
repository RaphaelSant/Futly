import type { Notification } from '@futly/supabase';
import { useRouter } from 'expo-router';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { EmptyState } from '@/features/matches/components';
import { ErrorScreen } from '@/features/matches/ScreenStates';
import { useMarkNotificationsRead, useNotifications } from '@/features/notifications/hooks';
import { colors } from '@/theme/colors';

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

function Item({ notification, onOpen }: { notification: Notification; onOpen: () => void }) {
  const unread = !notification.read_at;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${unread ? 'Nova: ' : ''}${notification.title}. ${notification.body}`}
      onPress={onOpen}
      style={({ pressed }) => [
        styles.item,
        unread && styles.itemUnread,
        pressed && { borderColor: colors.primary },
      ]}
    >
      <Text style={styles.icon}>{ICONS[notification.type] ?? '🔔'}</Text>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.title}>
          {notification.title}
          {unread ? '  •' : ''}
        </Text>
        <Text style={styles.body}>{notification.body}</Text>
        <Text style={styles.when}>{when.format(new Date(notification.created_at))}</Text>
      </View>
    </Pressable>
  );
}

export default function NotificationsScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const query = useNotifications();
  const markRead = useMarkNotificationsRead();
  const unread = (query.data ?? []).filter((n) => !n.read_at).length;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.h1}>Avisos</Text>
        {unread > 0 && (
          <Pressable
            accessibilityRole="button"
            onPress={() => markRead.mutate(undefined)}
            hitSlop={8}
          >
            <Text style={styles.link}>Marcar todas como lidas</Text>
          </Pressable>
        )}
      </View>
      {!session ? (
        <View style={styles.padded}>
          <EmptyState
            title="Entre para receber avisos"
            message="Vagas abertas, mudanças de horário, cancelamentos e times definidos aparecem aqui."
          />
          <Button title="Entrar" onPress={() => router.push('/sign-in')} />
        </View>
      ) : query.isPending ? (
        <ActivityIndicator
          style={{ marginTop: 32 }}
          color={colors.primary}
          accessibilityLabel="Carregando"
        />
      ) : query.isError ? (
        <ErrorScreen message={query.error.message} onRetry={() => void query.refetch()} />
      ) : (
        <FlatList
          data={query.data}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
          refreshControl={
            <RefreshControl
              refreshing={query.isRefetching}
              onRefresh={() => void query.refetch()}
              tintColor={colors.primary}
            />
          }
          ListEmptyComponent={
            <EmptyState
              title="Nenhum aviso"
              message="Quando algo mudar nas suas partidas, você fica sabendo por aqui."
            />
          }
          renderItem={({ item }) => (
            <Item
              notification={item}
              onOpen={() => {
                if (!item.read_at) markRead.mutate([item.id]);
                if (item.match_id) {
                  router.push({ pathname: '/partidas/[id]', params: { id: item.match_id } });
                }
              }}
            />
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 12,
    gap: 12,
  },
  h1: { color: colors.textPrimary, fontSize: 24, fontWeight: '900' },
  link: { color: colors.primary, fontWeight: '700' },
  padded: { padding: 20, gap: 12 },
  list: { padding: 20, paddingBottom: 40 },
  item: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
  },
  itemUnread: { borderColor: 'rgba(32,200,117,0.5)', backgroundColor: 'rgba(32,200,117,0.06)' },
  icon: { fontSize: 22 },
  title: { color: colors.textPrimary, fontSize: 15, fontWeight: '800' },
  body: { color: colors.textSecondary, fontSize: 14, lineHeight: 20 },
  when: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
});
