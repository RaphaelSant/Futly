// Cancela a assinatura PRO do usuário logado no Asaas.
// O benefício continua até o fim do período já pago: o status final chega
// pelo webhook SUBSCRIPTION_DELETED (fonte da verdade), não por esta resposta.
import {
  AsaasError,
  adminClient,
  asaas,
  asaasConfig,
  corsHeaders,
  fail,
  json,
  requestUser,
} from '../_shared/billing.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return fail('method_not_allowed', 405);

  const config = asaasConfig();
  if (!config) return fail('billing_not_configured', 503);

  const auth = await requestUser(req);
  if (!auth) return fail('auth_required', 401);

  const db = adminClient();
  const { data: subscription } = await db
    .from('subscriptions')
    .select('id, provider_subscription_id, current_period_end')
    .eq('user_id', auth.user.id)
    .in('status', ['active', 'past_due'])
    .not('provider_subscription_id', 'is', null)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!subscription?.provider_subscription_id) return fail('no_active_subscription', 404);

  try {
    await asaas(
      config,
      'DELETE',
      `/subscriptions/${encodeURIComponent(subscription.provider_subscription_id)}`,
    );
  } catch (error) {
    const detail =
      error instanceof AsaasError ? `${error.status} ${error.codes.join(',')}` : 'network';
    console.error(`cancel-subscription: falha no Asaas (${detail})`);
    return fail('provider_unavailable', 502);
  }

  await db.from('subscriptions').update({ cancel_at_period_end: true }).eq('id', subscription.id);
  return json({ canceled: true, access_until: subscription.current_period_end });
});
