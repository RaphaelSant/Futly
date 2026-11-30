import {
  cancelProSubscription,
  getMyBillingStatus,
  isCurrentUserAdmin,
  listBillingPlans,
  startProCheckout,
  updateBillingPlan,
  type PlanUpdate,
} from '@futly/supabase';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../auth/authContext';

export const billingKeys = {
  plans: ['billing', 'plans'] as const,
  status: (userId: string) => ['billing', 'status', userId] as const,
  admin: (userId: string) => ['billing', 'is-admin', userId] as const,
};

export function useBillingPlans() {
  return useQuery({ queryKey: billingKeys.plans, queryFn: () => listBillingPlans(supabase) });
}

/** Status do plano. `poll` = aguardando o webhook confirmar o pagamento. */
export function useBillingStatus(poll = false) {
  const { user } = useAuth();
  const userId = user?.id ?? '';
  return useQuery({
    queryKey: billingKeys.status(userId),
    queryFn: () => getMyBillingStatus(supabase),
    enabled: Boolean(userId),
    refetchInterval: (query) => (poll && !query.state.data?.is_pro ? 5000 : false),
  });
}

export function useIsAdmin() {
  const { user } = useAuth();
  const userId = user?.id ?? '';
  return useQuery({
    queryKey: billingKeys.admin(userId),
    queryFn: () => isCurrentUserAdmin(supabase),
    enabled: Boolean(userId),
    staleTime: 10 * 60_000,
  });
}

export function useStartCheckout() {
  return useMutation({
    mutationFn: (planCode: string) => startProCheckout(supabase, planCode),
    onSuccess: (url) => {
      window.location.assign(url);
    },
  });
}

export function useCancelSubscription() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => cancelProSubscription(supabase),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['billing'] });
    },
  });
}

export function useUpdatePlan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ planId, update }: { planId: string; update: PlanUpdate }) =>
      updateBillingPlan(supabase, planId, update),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: billingKeys.plans });
    },
  });
}
