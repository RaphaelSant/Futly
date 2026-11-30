// Cria a sessão de Checkout do Asaas para assinar o FUTLY PRO.
// O cliente envia só o código do plano; preço, ciclo e usuário são resolvidos
// aqui no servidor (spec 3.3 e 3.7). O retorno é apenas a URL do checkout.
import {
  AsaasError,
  adminClient,
  asaas,
  asaasConfig,
  corsHeaders,
  env,
  fail,
  json,
  requestUser,
  todayInPortoVelho,
} from '../_shared/billing.ts';

const CHECKOUT_MINUTES = 60;
const MAX_CHECKOUTS_PER_HOUR = 5;
// O Asaas exige imagem nos itens do checkout. 1x1 transparente como padrão;
// pode ser trocada pela marca com ASAAS_ITEM_IMAGE_BASE64.
const DEFAULT_ITEM_IMAGE =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

interface AsaasCheckout {
  id: string;
  link?: string;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return fail('method_not_allowed', 405);

  const config = asaasConfig();
  const appUrl = env('APP_URL')?.replace(/\/$/, '');
  if (!config || !appUrl) return fail('billing_not_configured', 503);

  const auth = await requestUser(req);
  if (!auth) return fail('auth_required', 401);
  const userId = auth.user.id;

  let planCode: unknown;
  try {
    ({ plan_code: planCode } = (await req.json()) as { plan_code?: unknown });
  } catch {
    return fail('invalid_request', 400);
  }
  if (typeof planCode !== 'string' || !/^[a-z0-9_]{2,40}$/.test(planCode)) {
    return fail('invalid_plan', 400);
  }

  const db = adminClient();

  const { data: plan } = await db
    .from('billing_plans')
    .select('id, code, name, description, price_cents, billing_cycle, is_active')
    .eq('code', planCode)
    .maybeSingle();
  if (!plan || !plan.is_active || !plan.billing_cycle || plan.price_cents <= 0) {
    return fail('invalid_plan', 400);
  }

  // Já é PRO? Não cria cobrança duplicada.
  const nowIso = new Date().toISOString();
  const { count: activeCount } = await db
    .from('user_entitlements')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('feature_key', 'pro')
    .eq('status', 'active')
    .or(`expires_at.is.null,expires_at.gt.${nowIso}`);
  if ((activeCount ?? 0) > 0) return fail('already_pro', 409);

  // Checkout pendente do mesmo plano ainda válido: reaproveita.
  const { data: pending } = await db
    .from('billing_checkouts')
    .select('checkout_url')
    .eq('user_id', userId)
    .eq('plan_id', plan.id)
    .eq('status', 'pending')
    .gt('expires_at', nowIso)
    .not('checkout_url', 'is', null)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (pending?.checkout_url) return json({ url: pending.checkout_url, reused: true });

  // Limite simples de tentativas por usuário.
  const hourAgo = new Date(Date.now() - 3_600_000).toISOString();
  const { count: recent } = await db
    .from('billing_checkouts')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .gt('created_at', hourAgo);
  if ((recent ?? 0) >= MAX_CHECKOUTS_PER_HOUR) return fail('too_many_attempts', 429);

  const { data: attempt, error: insertError } = await db
    .from('billing_checkouts')
    .insert({
      user_id: userId,
      plan_id: plan.id,
      amount_cents: plan.price_cents,
      billing_cycle: plan.billing_cycle,
      expires_at: new Date(Date.now() + CHECKOUT_MINUTES * 60_000).toISOString(),
    })
    .select('id')
    .single();
  if (insertError || !attempt) return fail('checkout_failed', 500);

  const billingTypes = (env('ASAAS_CHECKOUT_BILLING_TYPES') ?? 'CREDIT_CARD,PIX')
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);

  try {
    const checkout = await asaas<AsaasCheckout>(config, 'POST', '/checkouts', {
      billingTypes,
      chargeTypes: ['RECURRENT'],
      minutesToExpire: CHECKOUT_MINUTES,
      externalReference: attempt.id,
      callback: {
        successUrl: `${appUrl}/planos?checkout=sucesso`,
        cancelUrl: `${appUrl}/planos?checkout=cancelado`,
        expiredUrl: `${appUrl}/planos?checkout=expirado`,
      },
      items: [
        {
          name: plan.name.slice(0, 30),
          description: (plan.description ?? 'Assinatura FUTLY PRO').slice(0, 150),
          quantity: 1,
          value: plan.price_cents / 100,
          externalReference: plan.code,
          imageBase64: env('ASAAS_ITEM_IMAGE_BASE64') ?? DEFAULT_ITEM_IMAGE,
        },
      ],
      subscription: {
        cycle: plan.billing_cycle === 'yearly' ? 'YEARLY' : 'MONTHLY',
        nextDueDate: todayInPortoVelho(),
      },
    });

    if (!checkout.link) throw new AsaasError(502, ['missing_link']);

    await db
      .from('billing_checkouts')
      .update({ provider_checkout_id: checkout.id, checkout_url: checkout.link })
      .eq('id', attempt.id);

    // O retorno do navegador não libera nada: só o webhook confirma o pagamento.
    return json({ url: checkout.link });
  } catch (error) {
    await db.from('billing_checkouts').update({ status: 'failed' }).eq('id', attempt.id);
    const detail =
      error instanceof AsaasError ? `${error.status} ${error.codes.join(',')}` : 'network';
    console.error(`create-asaas-checkout: falha no Asaas (${detail})`);
    return fail('provider_unavailable', 502);
  }
});
