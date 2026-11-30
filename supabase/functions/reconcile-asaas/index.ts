// Conciliação (spec 3.4): reprocessa eventos com falha, expira períodos vencidos
// e confere no Asaas as assinaturas ativas, para recuperar eventos perdidos.
// Acesso: admin logado (JWT) ou agendamento com o header x-cron-secret
// (segredo RECONCILE_CRON_SECRET).
import {
  adminClient,
  asaas,
  asaasConfig,
  env,
  fail,
  json,
  requestUser,
  safeEqual,
} from '../_shared/billing.ts';

const MAX_ATTEMPTS = 10;

async function authorized(req: Request): Promise<boolean> {
  const cronSecret = env('RECONCILE_CRON_SECRET');
  const header = req.headers.get('x-cron-secret');
  if (cronSecret && header && safeEqual(header, cronSecret)) return true;
  const auth = await requestUser(req);
  if (!auth) return false;
  const { data } = await auth.client.rpc('current_user_is_admin');
  return data === true;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return fail('method_not_allowed', 405);
  if (!(await authorized(req))) return fail('unauthorized', 401);

  const db = adminClient();
  const summary = { reprocessed: 0, still_failed: 0, expired: 0, checked: 0, inactivated: 0 };

  // 1) Eventos pendentes ou com falha (até 14 dias, prazo de retenção do Asaas).
  const since = new Date(Date.now() - 14 * 86_400_000).toISOString();
  const { data: events } = await db
    .from('payment_webhook_events')
    .select('provider_event_id')
    .in('processing_status', ['received', 'failed'])
    .lt('attempts', MAX_ATTEMPTS)
    .gt('received_at', since)
    .order('received_at')
    .limit(200);
  for (const event of events ?? []) {
    const { data: status } = await db.rpc('process_asaas_event', {
      _event_id: event.provider_event_id,
    });
    if (status === 'failed') summary.still_failed += 1;
    else summary.reprocessed += 1;
  }

  // 2) Assinaturas ativas que o Asaas já não considera ativas (evento perdido).
  const config = asaasConfig();
  if (config) {
    const { data: subscriptions } = await db
      .from('subscriptions')
      .select('provider_subscription_id')
      .in('status', ['active', 'past_due'])
      .not('provider_subscription_id', 'is', null)
      .limit(200);
    for (const sub of subscriptions ?? []) {
      summary.checked += 1;
      try {
        const remote = await asaas<{ status?: string; deleted?: boolean }>(
          config,
          'GET',
          `/subscriptions/${encodeURIComponent(sub.provider_subscription_id!)}`,
        );
        if (remote.deleted || (remote.status && remote.status !== 'ACTIVE')) {
          const eventId = `reconcile:${sub.provider_subscription_id}:${new Date().toISOString().slice(0, 10)}`;
          await db.from('payment_webhook_events').upsert(
            {
              provider_event_id: eventId,
              event_type: 'SUBSCRIPTION_INACTIVATED',
              provider_object_id: sub.provider_subscription_id,
              payload: {
                subscription: {
                  id: sub.provider_subscription_id,
                  status: remote.status ?? 'DELETED',
                },
              },
            },
            { onConflict: 'provider_event_id', ignoreDuplicates: true },
          );
          await db.rpc('process_asaas_event', { _event_id: eventId });
          summary.inactivated += 1;
        }
      } catch {
        // Falha pontual na consulta: tenta de novo na próxima execução.
      }
    }
  }

  // 3) Períodos cancelados/atrasados que já passaram da tolerância.
  const { data: expired } = await db.rpc('expire_billing_periods');
  summary.expired = typeof expired === 'number' ? expired : 0;

  return json(summary);
});
