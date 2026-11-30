import { Link } from 'expo-router';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Alert, Button } from '@/components/ui';
import { colors } from '@/theme/colors';

export function LoadingScreen({ label }: { label: string }) {
  return (
    <View style={styles.center}>
      <ActivityIndicator color={colors.primary} size="large" accessibilityLabel={label} />
    </View>
  );
}

export function ErrorScreen({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <View style={styles.padded}>
      <Alert tone="error">{message}</Alert>
      <Button title="Tentar novamente" variant="secondary" onPress={onRetry} />
    </View>
  );
}

export function NotFoundScreen({ message }: { message: string }) {
  return (
    <View style={styles.padded}>
      <Text style={styles.title}>Partida não encontrada</Text>
      <Text style={styles.muted}>{message}</Text>
      <Link href="/explorar" style={styles.link}>
        Explorar partidas
      </Link>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  padded: { padding: 20, gap: 12 },
  title: { color: colors.textPrimary, fontSize: 22, fontWeight: '900' },
  muted: { color: colors.textSecondary, fontSize: 14 },
  link: { color: colors.primary, fontWeight: '700', fontSize: 15 },
});
