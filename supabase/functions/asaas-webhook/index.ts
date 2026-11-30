// Recebe os webhooks do Asaas (spec 3.4).
// 1. Valida o header asaas-access-token (segredo ASAAS_WEBHOOK_TOKEN).
// 2. Grava o evento uma única vez (provider_event_id único: reenvios não duplicam).
// 3. Processa de forma transacional e idempotente no banco (process_asaas_event).
// 4. Responde 200 rápido. Falhas de processamento ficam registradas e são
//    reprocessadas pela conciliação; só falha de gravação devolve erro (o Asaas reenvia).
import { adminClient, env, json, safeEqual } from '../_shared/billing.ts';

type Payload = Record<string, unknown>;

function pick(source: unknown, keys: string[]): Payload | undefined {
  if (!source || typeof source !== 'object') return undefined;
  const record = source as Payload;
  return Object.fromEntries(keys.filter((k) => record[k] !== undefined).map((k) => [k, record[k]]));
}

/** Guarda só o necessário para conciliar (sem nome, documento, e-mail ou cartão). */
function minimize(body: Payload): Payload {
  return {
    ...(body.checkout
      ? { checkout: pick(body.checkout, ['id', 'status', 'customer', 'externalReference']) }
      : {}),
    ...(body.payment
      ? {
          payment: pick(body.payment, [
            'id',
            'customer',
            'subscription',
            'value',
            'netValue',
            'status',
            'billingType',
            'dueDate',
            'paymentDate',
            'confirmedDate',
            'externalReference',
          ]),
        }
      : {}),
    ...(body.subscription
      ? {
          subscription: pick(body.subscription, [
            'id',
            'customer',
            'status',
            'cycle',
            'nextDueDate',
            'externalReference',
          ]),
        }
      : {}),
  };
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  const expected = env('ASAAS_WEBHOOK_TOKEN');
  if (!expected) return json({ error: 'billing_not_configured' }, 503);
  const received = req.headers.get('asaas-access-token') ?? '';
  if (!safeEqual(received, expected)) return json({ error: 'unauthorized' }, 401);

  let body: Payload;
  try {
    body = (await req.json()) as Payload;
  } catch {
    return json({ error: 'invalid_json' }, 400);
  }
  const eventId = typeof body.id === 'string' ? body.id : null;
  const eventType = typeof body.event === 'string' ? body.event : null;
  if (!eventId || !eventType) return json({ error: 'invalid_event' }, 400);

  const payload = minimize(body);
  const objectId =
    ((payload.payment ?? payload.checkout ?? payload.subscription) as Payload | undefined)?.id ??
    null;

  const db = adminClient();
  const { error: insertError } = await db.from('payment_webhook_events').upsert(
    {
      provider_event_id: eventId,
      event_type: eventType,
      provider_object_id: typeof objectId === 'string' ? objectId : null,
      payload,
    },
    { onConflict: 'provider_event_id', ignoreDuplicates: true },
  );
  if (insertError) {
    console.error('asaas-webhook: falha ao gravar evento');
    return json({ error: 'storage_failed' }, 500);
  }

  const { data: status, error: processError } = await db.rpc('process_asaas_event', {
    _event_id: eventId,
  });
  if (processError) console.error('asaas-webhook: falha ao processar (fica para conciliação)');

  return json({ received: true, status: status ?? 'received' });
});
