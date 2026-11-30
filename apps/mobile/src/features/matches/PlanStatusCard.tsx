import { getMyBillingStatus } from '@futly/supabase';
import { useQuery } from '@tanstack/react-query';
import { StyleSheet, Text, View } from 'react-native';
import { useAuth } from '@/features/auth/AuthProvider';
import { supabase } from '@/lib/supabase';
import { colors } from '@/theme/colors';

const dateFormat = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

/**
 * Só exibe o plano. A contratação do PRO acontece no FUTLY web: as lojas
 * (App Store / Google Play) não permitem vender assinatura digital no app por
 * link de pagamento externo.
 */
export function PlanStatusCard() {
  const { session } = useAuth();
  const userId = session?.user.id ?? '';
  const status = useQuery({
    queryKey: ['billing', 'status', userId],
    queryFn: () => getMyBillingStatus(supabase),
    enabled: Boolean(userId),
  });
  if (!status.data) return null;
  const s = status.data;
  const until = s.current_period_end ? dateFormat.format(new Date(s.current_period_end)) : null;
  return (
    <View style={[styles.card, s.is_pro && { borderColor: 'rgba(32,200,117,0.5)' }]}>
      <Text style={styles.kicker}>SEU PLANO</Text>
      <Text style={styles.title}>{s.is_pro ? s.plan_name : 'Gratuito'}</Text>
      {s.is_pro && until && (
        <Text style={styles.muted}>
          {s.cancel_at_period_end ? `Cancelado · PRO até ${until}` : `Renova em ${until}`}
        </Text>
      )}
      {s.subscription_status === 'past_due' && (
        <Text style={[styles.muted, { color: colors.warning }]}>Pagamento em atraso.</Text>
      )}
      {!s.is_pro && (
        <Text style={styles.muted}>Assinaturas são gerenciadas no FUTLY pelo site.</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 20,
    padding: 16,
    gap: 4,
  },
  kicker: { color: colors.textSecondary, fontSize: 11, fontWeight: '700', letterSpacing: 1.5 },
  title: { color: colors.textPrimary, fontSize: 18, fontWeight: '800' },
  muted: { color: colors.textSecondary, fontSize: 13 },
});
