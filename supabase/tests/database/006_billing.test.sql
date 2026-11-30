-- Testes da Etapa 5: planos, webhook do Asaas (idempotência), entitlements e limites.
-- Executar com: pnpm db:test  (supabase test db)
begin;
create extension if not exists pgtap with schema extensions;

select plan(20);

insert into auth.users (id, email, raw_user_meta_data) values
  ('f0000000-0000-0000-0000-000000000001', 'pro@test.local', '{"display_name":"Assinante"}');

-- Tentativa de checkout criada pela Edge Function (service_role)
insert into public.billing_checkouts (id, user_id, plan_id, amount_cents, billing_cycle, provider_checkout_id, checkout_url)
select 'c0c0c0c0-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001', p.id,
       p.price_cents, p.billing_cycle, 'chk_test_1', 'https://sandbox.asaas.com/checkoutSession/show/chk_test_1'
from public.billing_plans p where p.code = 'pro_monthly';

-- ---------------------------------------------------------------------
-- Permissões
-- ---------------------------------------------------------------------
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select is((select count(*)::int from public.billing_plans), 3, 'visitante vê os planos ativos');
select throws_ok($$ select * from public.get_my_billing_status() $$, '42501', null,
  'visitante não consulta status de cobrança');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"f0000000-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select is_pro from public.get_my_billing_status()), false, 'usuário começa no Gratuito');
select is(
  (select pending_checkout_url from public.get_my_billing_status()),
  'https://sandbox.asaas.com/checkoutSession/show/chk_test_1',
  'checkout pendente é oferecido para retomar'
);
select throws_ok(
  $$ insert into public.user_entitlements (user_id, feature_key, source_type) values
     ('f0000000-0000-0000-0000-000000000001', 'pro', 'admin_grant') $$,
  '42501', null, 'usuário não se concede PRO'
);
select throws_ok($$ select public.process_asaas_event('x') $$, '42501', null,
  'usuário não processa evento de pagamento');
select is((select count(*)::int from public.payment_webhook_events), 0, 'usuário não lê webhooks');
update public.billing_plans set price_cents = 1 where code = 'pro_monthly';
reset role;
select is((select price_cents from public.billing_plans where code = 'pro_monthly'), 990,
  'usuário comum não altera preço');

-- ---------------------------------------------------------------------
-- Webhook: pagamento chega ANTES do checkout (ordem não garantida)
-- ---------------------------------------------------------------------
set local role service_role;
insert into public.payment_webhook_events (provider_event_id, event_type, provider_object_id, payload) values
  ('evt_pay_1', 'PAYMENT_CONFIRMED', 'pay_1',
   '{"payment":{"id":"pay_1","customer":"cus_1","subscription":"sub_1","value":9.9,"status":"CONFIRMED","billingType":"PIX","dueDate":"2026-12-01"}}'),
  ('evt_chk_1', 'CHECKOUT_PAID', 'chk_test_1',
   '{"checkout":{"id":"chk_test_1","customer":"cus_1","status":"PAID"}}');

select is(public.process_asaas_event('evt_pay_1'), 'failed',
  'pagamento sem vínculo fica para reprocessar (não é ignorado)');
select is(public.process_asaas_event('evt_chk_1'), 'processed', 'checkout pago vincula o cliente');
select is(
  (select processing_status from public.payment_webhook_events where provider_event_id = 'evt_pay_1'),
  'processed', 'pagamento pendente é reprocessado ao vincular o cliente'
);
reset role;

select results_eq(
  $$ select status::text, current_period_end::date from public.subscriptions
     where provider_subscription_id = 'sub_1' $$,
  $$ values ('active'::text, '2027-01-01'::date) $$,
  'assinatura ativa até o fim do ciclo mensal'
);

set local role authenticated;
set local request.jwt.claims = '{"sub":"f0000000-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select is_pro from public.get_my_billing_status()), true, 'PRO liberado só após pagamento confirmado');
reset role;

-- Idempotência
set local role service_role;
select is(public.process_asaas_event('evt_pay_1'), 'processed', 'reprocessar evento já tratado não faz nada');
select throws_ok(
  $$ insert into public.payment_webhook_events (provider_event_id, event_type, payload)
     values ('evt_pay_1', 'PAYMENT_CONFIRMED', '{}') $$,
  '23505', null, 'evento repetido do Asaas não é gravado duas vezes'
);
reset role;
select is((select count(*)::int from public.payments where provider_payment_id = 'pay_1'), 1,
  'uma cobrança, sem duplicidade');

-- ---------------------------------------------------------------------
-- Cancelamento e estorno
-- ---------------------------------------------------------------------
set local role service_role;
insert into public.payment_webhook_events (provider_event_id, event_type, payload) values
  ('evt_sub_del', 'SUBSCRIPTION_DELETED', '{"subscription":{"id":"sub_1","status":"INACTIVE"}}'),
  ('evt_refund', 'PAYMENT_REFUNDED',
   '{"payment":{"id":"pay_1","customer":"cus_1","subscription":"sub_1","value":9.9,"status":"REFUNDED","dueDate":"2026-12-01"}}'),
  ('evt_avulso', 'PAYMENT_CONFIRMED', '{"payment":{"id":"pay_x","customer":"cus_1","value":5}}');
select public.process_asaas_event('evt_sub_del');
reset role;

select results_eq(
  $$ select s.status::text, e.status, e.expires_at = s.current_period_end
     from public.subscriptions s
     join public.user_entitlements e on e.source_id = s.id
     where s.provider_subscription_id = 'sub_1' $$,
  $$ values ('canceled'::text, 'active'::text, true) $$,
  'cancelamento mantém o PRO até o fim do período pago'
);

set local role service_role;
select public.process_asaas_event('evt_refund');
select is(public.process_asaas_event('evt_avulso'), 'ignored', 'cobrança avulsa é ignorada');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"f0000000-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select is_pro from public.get_my_billing_status()), false, 'estorno revoga o PRO na hora');
reset role;

-- ---------------------------------------------------------------------
-- Limite mensal de partidas do Gratuito (configurável; nulo = sem limite)
-- ---------------------------------------------------------------------
update public.billing_plans set features = features || '{"monthly_match_limit": 1}' where code = 'free';
insert into public.venues (name, address, city_id, latitude, longitude, venue_type, created_by)
select 'Arena Limite', 'Rua 6', id, -8.76, -63.9, 'society', 'f0000000-0000-0000-0000-000000000001'
from public.cities where slug = 'porto-velho-ro';
set local role authenticated;
set local request.jwt.claims = '{"sub":"f0000000-0000-0000-0000-000000000001","role":"authenticated"}';
insert into public.matches (venue_id, title, modality, starts_at, ends_at, capacity)
select id, 'Primeira do mês', 'society', now() + interval '1 day', now() + interval '1 day 1 hour', 10
from public.venues where name = 'Arena Limite';
select throws_ok(
  $$ insert into public.matches (venue_id, title, modality, starts_at, ends_at, capacity)
     select id, 'Segunda do mês', 'society', now() + interval '2 days', now() + interval '2 days 1 hour', 10
     from public.venues where name = 'Arena Limite' $$,
  'P0001', 'FUTLY:match_limit_reached', 'Gratuito respeita o limite mensal quando configurado'
);
reset role;

select * from finish();
rollback;
