import type { FutlyClient } from './client';
import type { Tables } from './database.types';
import { FutlyDataError, toDataError } from './errors';

export type BillingPlan = Tables<'billing_plans'>;

export interface BillingStatus {
  plan_code: string;
  plan_name: string;
  is_pro: boolean;
  pro_expires_at: string | null;
  subscription_status:
    'pending' | 'active' | 'past_due' | 'canceled' | 'expired' | 'refunded' | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  pending_checkout_url: string | null;
}

/** Códigos devolvidos pelas Edge Functions de cobrança. */
const FUNCTION_ERRORS: Record<string, string> = {
  billing_not_configured:
    'A contratação do PRO ainda não está disponível. Tente novamente mais tarde.',
  auth_required: 'Entre na sua conta para assinar.',
  invalid_plan: 'Plano indisponível.',
  already_pro: 'Você já é PRO.',
  too_many_attempts: 'Muitas tentativas em pouco tempo. Aguarde alguns minutos.',
  provider_unavailable: 'O serviço de pagamento não respondeu. Tente novamente em instantes.',
  checkout_failed: 'Não foi possível iniciar o pagamento. Tente novamente.',
  no_active_subscription: 'Você não tem assinatura ativa para cancelar.',
};

async function functionError(error: unknown): Promise<FutlyDataError> {
  // FunctionsHttpError traz a Response em `context`.
  const context = (error as { context?: Response } | null)?.context;
  let code: string | undefined;
  if (context && typeof context.json === 'function') {
    try {
      code = ((await context.json()) as { error?: string }).error;
    } catch {
      code = undefined;
    }
  }
  return new FutlyDataError(
    (code && FUNCTION_ERRORS[code]) ?? 'Não foi possível concluir a operação. Tente novamente.',
    code,
  );
}

export async function listBillingPlans(client: FutlyClient): Promise<BillingPlan[]> {
  const { data, error } = await client.from('billing_plans').select('*').order('sort_order');
  if (error) throw toDataError(error);
  return data;
}

const FREE_STATUS: BillingStatus = {
  plan_code: 'free',
  plan_name: 'Gratuito',
  is_pro: false,
  pro_expires_at: null,
  subscription_status: null,
  current_period_end: null,
  cancel_at_period_end: false,
  pending_checkout_url: null,
};

export async function getMyBillingStatus(client: FutlyClient): Promise<BillingStatus> {
  const { data, error } = await client.rpc('get_my_billing_status');
  if (error) throw toDataError(error);
  const row = data[0];
  if (!row) return FREE_STATUS;
  return {
    ...row,
    pro_expires_at: row.pro_expires_at ?? null,
    subscription_status: row.subscription_status ?? null,
    current_period_end: row.current_period_end ?? null,
    pending_checkout_url: row.pending_checkout_url ?? null,
  };
}

/** Inicia o checkout hospedado do Asaas. O PRO só é liberado pelo webhook. */
export async function startProCheckout(client: FutlyClient, planCode: string): Promise<string> {
  const { data, error } = await client.functions.invoke<{ url?: string }>('create-asaas-checkout', {
    body: { plan_code: planCode },
  });
  if (error) throw await functionError(error);
  if (!data?.url || !isTrustedCheckoutUrl(data.url)) {
    throw new FutlyDataError(FUNCTION_ERRORS.checkout_failed!);
  }
  return data.url;
}

/**
 * Só redireciona para páginas de pagamento do Asaas (https, domínio asaas.com).
 * Defesa extra: mesmo que a resposta seja adulterada, o usuário não vai para outro site.
 */
export function isTrustedCheckoutUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'asaas.com' || parsed.hostname.endsWith('.asaas.com'))
    );
  } catch {
    return false;
  }
}

export async function cancelProSubscription(client: FutlyClient): Promise<void> {
  const { error } = await client.functions.invoke('cancel-subscription', { body: {} });
  if (error) throw await functionError(error);
}

export async function isCurrentUserAdmin(client: FutlyClient): Promise<boolean> {
  const { data, error } = await client.rpc('current_user_is_admin');
  if (error) throw toDataError(error);
  return data === true;
}

export interface PlanUpdate {
  name: string;
  description: string | null;
  price_cents: number;
  benefits: string[];
  is_active: boolean;
  features: Record<string, unknown>;
}

/** Só admin (RLS). Mudar o preço não altera cobranças já criadas. */
export async function updateBillingPlan(
  client: FutlyClient,
  planId: string,
  update: PlanUpdate,
): Promise<BillingPlan> {
  const { data, error } = await client
    .from('billing_plans')
    .update({ ...update, features: update.features as never })
    .eq('id', planId)
    .select('*')
    .maybeSingle();
  if (error) throw toDataError(error);
  if (!data) throw new FutlyDataError('Só administradores alteram planos.');
  return data;
}
