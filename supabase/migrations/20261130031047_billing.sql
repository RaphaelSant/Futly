-- =====================================================================
-- FUTLY — Migration 0010: planos, assinaturas e entitlements (Etapa 5, Asaas)
-- =====================================================================
-- Decisões (spec 2 e 3, ver docs/ROADMAP.md):
--  * Toda comunicação com o Asaas acontece nas Edge Functions. O banco só
--    guarda estado; a chave da API nunca chega ao cliente.
--  * O acesso PRO vem de user_entitlements (função has_entitlement), nunca de
--    um campo editável. Só o webhook confirmado concede o benefício.
--  * Webhook idempotente: provider_event_id é único; reprocessar não duplica.
--  * Cancelamento mantém o benefício até o fim do período pago; atraso tem
--    tolerância configurável (billing.grace_days); estorno/chargeback revoga.
--  * Preço é lido do plano no banco e gravado na tentativa de checkout:
--    mudar o preço não altera cobranças já criadas.
--  * Plano Gratuito: limite mensal de criação de partidas configurável em
--    features.monthly_match_limit (nulo = sem limite, valor inicial).
-- =====================================================================

create type public.billing_cycle as enum ('monthly', 'yearly');
create type public.subscription_status as enum (
  'pending', 'active', 'past_due', 'canceled', 'expired', 'refunded'
);

-- ---------------------------------------------------------------------
-- Configurações administrativas
-- ---------------------------------------------------------------------
create table public.app_settings (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.app_settings enable row level security;
create policy "app_settings: admin lê"
  on public.app_settings for select to authenticated using ((select private.is_admin()));
create policy "app_settings: admin altera"
  on public.app_settings for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
revoke insert, delete, truncate on public.app_settings from anon, authenticated;

insert into public.app_settings (key, value) values ('billing.grace_days', '3');

-- ---------------------------------------------------------------------
-- Planos
-- ---------------------------------------------------------------------
create table public.billing_plans (
  id            uuid primary key default gen_random_uuid(),
  code          text not null unique check (code ~ '^[a-z0-9_]{2,40}$'),
  name          text not null check (char_length(name) between 2 and 60),
  description   text check (description is null or char_length(description) <= 500),
  price_cents   integer not null default 0 check (price_cents between 0 and 1000000),
  currency      char(3) not null default 'BRL' check (currency = 'BRL'),
  billing_cycle public.billing_cycle, -- nulo = plano gratuito
  features      jsonb not null default '{}'::jsonb,
  benefits      text[] not null default '{}',
  is_active     boolean not null default true,
  sort_order    smallint not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint billing_plans_paid_has_cycle check (
    (price_cents = 0 and billing_cycle is null) or (price_cents > 0 and billing_cycle is not null)
  )
);

create trigger billing_plans_set_updated_at
  before update on public.billing_plans
  for each row execute function public.set_updated_at();

alter table public.billing_plans enable row level security;

create policy "billing_plans: planos ativos são públicos; admin vê todos"
  on public.billing_plans for select
  to anon, authenticated
  using (is_active or (select private.is_admin()));
create policy "billing_plans: admin cria"
  on public.billing_plans for insert to authenticated with check ((select private.is_admin()));
create policy "billing_plans: admin altera"
  on public.billing_plans for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
revoke delete, truncate on public.billing_plans from anon, authenticated;

insert into public.billing_plans
  (code, name, description, price_cents, billing_cycle, features, benefits, sort_order)
values
  ('free', 'Gratuito', 'Para jogar e organizar suas peladas.', 0, null,
   '{"monthly_match_limit": null}',
   array['Explorar partidas no mapa', 'Confirmar presença e jogar',
         'Organizar partidas', 'Súmula, estatísticas e rankings'], 0),
  ('pro_monthly', 'FUTLY PRO Mensal', 'Para quem organiza com frequência.', 990, 'monthly',
   '{"pro": true, "monthly_match_limit": null}',
   array['Tudo do Gratuito', 'Partidas sem limite mensal', 'Novos recursos PRO primeiro'], 1),
  ('pro_yearly', 'FUTLY PRO Anual', 'O PRO com desconto pagando o ano.', 9900, 'yearly',
   '{"pro": true, "monthly_match_limit": null}',
   array['Tudo do PRO Mensal', 'Cerca de 2 meses grátis'], 2);

-- ---------------------------------------------------------------------
-- Cliente Asaas, tentativas de checkout, assinaturas e pagamentos
-- ---------------------------------------------------------------------
create table public.asaas_customers (
  user_id           uuid primary key references auth.users (id) on delete cascade,
  asaas_customer_id text not null unique,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create table public.billing_checkouts (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null references auth.users (id) on delete cascade,
  plan_id              uuid not null references public.billing_plans (id) on delete restrict,
  amount_cents         integer not null check (amount_cents > 0),
  billing_cycle        public.billing_cycle not null,
  provider             text not null default 'asaas',
  provider_checkout_id text unique,
  checkout_url         text,
  status               text not null default 'pending'
                         check (status in ('pending', 'paid', 'canceled', 'expired', 'failed')),
  expires_at           timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

create index billing_checkouts_user_idx on public.billing_checkouts (user_id, created_at desc);
create index billing_checkouts_plan_idx on public.billing_checkouts (plan_id);

create table public.subscriptions (
  id                       uuid primary key default gen_random_uuid(),
  user_id                  uuid not null references auth.users (id) on delete cascade,
  plan_id                  uuid not null references public.billing_plans (id) on delete restrict,
  checkout_id              uuid references public.billing_checkouts (id) on delete set null,
  provider                 text not null default 'asaas',
  provider_subscription_id text unique,
  status                   public.subscription_status not null default 'pending',
  current_period_start     timestamptz,
  current_period_end       timestamptz,
  cancel_at_period_end     boolean not null default false,
  canceled_at              timestamptz,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now()
);

create index subscriptions_user_idx on public.subscriptions (user_id, created_at desc);
create index subscriptions_plan_idx on public.subscriptions (plan_id);
create index subscriptions_checkout_idx on public.subscriptions (checkout_id);

create table public.payments (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null references auth.users (id) on delete cascade,
  subscription_id      uuid references public.subscriptions (id) on delete set null,
  provider             text not null default 'asaas',
  provider_payment_id  text not null unique,
  amount_cents         integer not null check (amount_cents >= 0),
  currency             char(3) not null default 'BRL',
  status               text not null,
  payment_method       text,
  due_date             date,
  paid_at              timestamptz,
  refunded_at          timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

create index payments_user_idx on public.payments (user_id, created_at desc);
create index payments_subscription_idx on public.payments (subscription_id);

create table public.payment_webhook_events (
  id                 uuid primary key default gen_random_uuid(),
  provider           text not null default 'asaas',
  provider_event_id  text not null unique,
  event_type         text not null,
  provider_object_id text,
  processing_status  text not null default 'received'
                       check (processing_status in ('received', 'processed', 'ignored', 'failed')),
  -- Payload mínimo (sem dados do pagador): ids, status, valores e datas.
  payload            jsonb not null,
  attempts           smallint not null default 0,
  error_message      text,
  received_at        timestamptz not null default now(),
  processed_at       timestamptz
);

create index payment_webhook_events_status_idx
  on public.payment_webhook_events (processing_status, received_at);

create table public.user_entitlements (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  feature_key text not null check (feature_key ~ '^[a-z0-9_]{2,40}$'),
  source_type text not null check (source_type in ('subscription', 'admin_grant')),
  source_id   uuid,
  starts_at   timestamptz not null default now(),
  expires_at  timestamptz,
  status      text not null default 'active' check (status in ('active', 'revoked')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint user_entitlements_source_unique unique (source_type, source_id, feature_key)
);

create index user_entitlements_user_idx on public.user_entitlements (user_id, feature_key);

do $$
declare
  _t text;
begin
  foreach _t in array array['asaas_customers', 'billing_checkouts', 'subscriptions', 'payments', 'user_entitlements'] loop
    execute format('create trigger %I before update on public.%I for each row execute function public.set_updated_at()',
                   _t || '_set_updated_at', _t);
  end loop;
end $$;

-- RLS: o usuário lê só o que é dele; escrita só pelo backend (service_role).
alter table public.asaas_customers enable row level security;
alter table public.billing_checkouts enable row level security;
alter table public.subscriptions enable row level security;
alter table public.payments enable row level security;
alter table public.payment_webhook_events enable row level security;
alter table public.user_entitlements enable row level security;

create policy "billing_checkouts: usuário lê os próprios"
  on public.billing_checkouts for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));
create policy "subscriptions: usuário lê as próprias"
  on public.subscriptions for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));
create policy "payments: usuário lê os próprios"
  on public.payments for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));
create policy "user_entitlements: usuário lê os próprios"
  on public.user_entitlements for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));
create policy "payment_webhook_events: admin lê"
  on public.payment_webhook_events for select to authenticated
  using ((select private.is_admin()));
-- asaas_customers: sem policy (só backend).

do $$
declare
  _t text;
begin
  foreach _t in array array['asaas_customers', 'billing_checkouts', 'subscriptions', 'payments',
                            'payment_webhook_events', 'user_entitlements'] loop
    execute format('revoke insert, update, delete, truncate on public.%I from anon, authenticated', _t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- Direitos vigentes
-- ---------------------------------------------------------------------
create or replace function private.has_entitlement(_user_id uuid, _feature text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_entitlements e
    where e.user_id = _user_id
      and e.feature_key = _feature
      and e.status = 'active'
      and e.starts_at <= now()
      and (e.expires_at is null or e.expires_at > now())
  );
$$;

revoke execute on function private.has_entitlement(uuid, text) from public, anon;
grant execute on function private.has_entitlement(uuid, text) to authenticated, service_role;

-- Status de cobrança do usuário logado (para a tela de planos).
create or replace function public.get_my_billing_status()
returns table (
  plan_code            text,
  plan_name            text,
  is_pro               boolean,
  pro_expires_at       timestamptz,
  subscription_status  public.subscription_status,
  current_period_end   timestamptz,
  cancel_at_period_end boolean,
  pending_checkout_url text
)
language sql
stable
security definer
set search_path = ''
as $$
  with me as (select (select auth.uid()) as uid),
  sub as (
    select s.*, p.code, p.name from public.subscriptions s
    join public.billing_plans p on p.id = s.plan_id, me
    where s.user_id = me.uid
    order by (s.status in ('active', 'past_due')) desc, s.created_at desc
    limit 1
  ),
  ent as (
    select max(e.expires_at) as expires_at, bool_or(e.expires_at is null) as no_expiry
    from public.user_entitlements e, me
    where e.user_id = me.uid and e.feature_key = 'pro' and e.status = 'active'
      and e.starts_at <= now() and (e.expires_at is null or e.expires_at > now())
  ),
  pending as (
    select c.checkout_url from public.billing_checkouts c, me
    where c.user_id = me.uid and c.status = 'pending'
      and c.checkout_url is not null and (c.expires_at is null or c.expires_at > now())
    order by c.created_at desc limit 1
  )
  select
    case when private.has_entitlement(me.uid, 'pro') then coalesce((select code from sub), 'pro') else 'free' end,
    case when private.has_entitlement(me.uid, 'pro') then coalesce((select name from sub), 'FUTLY PRO') else 'Gratuito' end,
    private.has_entitlement(me.uid, 'pro'),
    case when (select no_expiry from ent) then null else (select expires_at from ent) end,
    (select status from sub),
    (select current_period_end from sub),
    coalesce((select cancel_at_period_end from sub), false),
    (select checkout_url from pending)
  from me
  where me.uid is not null;
$$;

revoke execute on function public.get_my_billing_status() from public, anon;
grant execute on function public.get_my_billing_status() to authenticated;

-- Para a interface esconder/mostrar telas administrativas (o RLS continua valendo).
create or replace function public.current_user_is_admin()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select private.is_admin();
$$;

grant execute on function public.current_user_is_admin() to authenticated;

-- ---------------------------------------------------------------------
-- Limite mensal de criação de partidas do plano Gratuito (backend, spec 8.12)
-- ---------------------------------------------------------------------
create or replace function public.enforce_match_creation_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  _limit int;
  _created int;
begin
  if private.has_entitlement(new.organizer_id, 'pro') or private.is_admin() then
    return new;
  end if;
  select (p.features ->> 'monthly_match_limit')::int into _limit
  from public.billing_plans p where p.code = 'free';
  if _limit is null then
    return new;
  end if;
  select count(*) into _created
  from public.matches m
  where m.organizer_id = new.organizer_id
    and m.created_at >= date_trunc('month', now() at time zone 'America/Porto_Velho') at time zone 'America/Porto_Velho';
  if _created >= _limit then
    raise exception 'FUTLY:match_limit_reached' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke execute on function public.enforce_match_creation_limit() from public, anon, authenticated;

create trigger matches_enforce_creation_limit
  before insert on public.matches
  for each row execute function public.enforce_match_creation_limit();

-- ---------------------------------------------------------------------
-- Processamento de eventos do Asaas (chamado pela Edge Function asaas-webhook
-- com service_role). Idempotente: o evento é gravado uma vez e só é
-- processado se ainda não foi.
-- ---------------------------------------------------------------------
create or replace function private.cycle_interval(_cycle public.billing_cycle)
returns interval
language sql
immutable
set search_path = ''
as $$
  select case _cycle when 'yearly' then interval '1 year' else interval '1 month' end;
$$;

create or replace function private.grace_interval()
returns interval
language sql
stable
security definer
set search_path = ''
as $$
  select make_interval(days => coalesce(
    (select (s.value #>> '{}')::int from public.app_settings s where s.key = 'billing.grace_days'), 3));
$$;

-- Resolve o usuário de um evento: referência externa (nossa tentativa de
-- checkout), assinatura já conhecida ou cliente Asaas vinculado.
create or replace function private.resolve_billing_user(
  _external_reference text,
  _subscription_id text,
  _customer_id text
)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  _uid uuid;
begin
  if _external_reference ~ '^[0-9a-f-]{36}$' then
    select c.user_id into _uid from public.billing_checkouts c where c.id = _external_reference::uuid;
    if _uid is not null then return _uid; end if;
  end if;
  if _subscription_id is not null then
    select s.user_id into _uid from public.subscriptions s where s.provider_subscription_id = _subscription_id;
    if _uid is not null then return _uid; end if;
  end if;
  if _customer_id is not null then
    select a.user_id into _uid from public.asaas_customers a where a.asaas_customer_id = _customer_id;
  end if;
  return _uid;
end;
$$;

create or replace function private.sync_subscription_entitlement(_subscription_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  _sub public.subscriptions%rowtype;
  _expires timestamptz;
  _status text;
begin
  select * into _sub from public.subscriptions s where s.id = _subscription_id;
  if not found then return; end if;

  if _sub.status = 'refunded' then
    _status := 'revoked';
    _expires := now();
  elsif _sub.status in ('active', 'past_due') then
    _status := 'active';
    _expires := _sub.current_period_end + private.grace_interval();
  elsif _sub.status = 'canceled' then
    -- Benefício até o fim do período já pago.
    _status := 'active';
    _expires := _sub.current_period_end;
  else
    _status := 'revoked';
    _expires := now();
  end if;

  insert into public.user_entitlements (user_id, feature_key, source_type, source_id, starts_at, expires_at, status)
  values (_sub.user_id, 'pro', 'subscription', _sub.id,
          coalesce(_sub.current_period_start, now()), _expires, _status)
  on conflict on constraint user_entitlements_source_unique do update
    set expires_at = excluded.expires_at, status = excluded.status;
end;
$$;

create or replace function public.process_asaas_event(_event_id text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  _evt public.payment_webhook_events%rowtype;
  _type text;
  _p jsonb;
  _uid uuid;
  _checkout public.billing_checkouts%rowtype;
  _plan public.billing_plans%rowtype;
  _sub_id uuid;
  _provider_sub text;
  _period_start timestamptz;
  _checkout_customer text;
  _pending_event text;
  _result text := 'processed';
begin
  select * into _evt from public.payment_webhook_events e
  where e.provider_event_id = _event_id for update;
  if not found then
    raise exception 'FUTLY:event_not_found' using errcode = 'P0001';
  end if;
  if _evt.processing_status in ('processed', 'ignored') then
    return _evt.processing_status; -- idempotente
  end if;

  update public.payment_webhook_events e set attempts = e.attempts + 1 where e.id = _evt.id;
  _type := _evt.event_type;

  begin
    -- ----------------------------- Checkout ------------------------------
    if _type like 'CHECKOUT_%' then
      _p := _evt.payload -> 'checkout';
      select * into _checkout from public.billing_checkouts c
      where c.provider_checkout_id = _p ->> 'id'
         or (_p ->> 'externalReference' ~ '^[0-9a-f-]{36}$' and c.id = (_p ->> 'externalReference')::uuid)
      limit 1;
      if not found then
        _result := 'ignored';
      else
        if _p ->> 'customer' is not null then
          insert into public.asaas_customers (user_id, asaas_customer_id)
          values (_checkout.user_id, _p ->> 'customer')
          on conflict (user_id) do update set asaas_customer_id = excluded.asaas_customer_id;
        end if;
        update public.billing_checkouts c set status = case _type
            when 'CHECKOUT_PAID' then 'paid'
            when 'CHECKOUT_CANCELED' then 'canceled'
            when 'CHECKOUT_EXPIRED' then 'expired'
            else c.status end
        where c.id = _checkout.id;
        -- O acesso PRO só é liberado pelo pagamento confirmado (PAYMENT_*).
        _checkout_customer := _p ->> 'customer';
      end if;

    -- ----------------------------- Cobranças -----------------------------
    elsif _type like 'PAYMENT_%' then
      _p := _evt.payload -> 'payment';
      _provider_sub := _p ->> 'subscription';
      _uid := private.resolve_billing_user(_p ->> 'externalReference', _provider_sub, _p ->> 'customer');

      if _provider_sub is null then
        _result := 'ignored'; -- cobrança avulsa ou de outro sistema
      elsif _uid is null then
        -- A ordem dos eventos não é garantida: o vínculo do cliente pode chegar
        -- depois (CHECKOUT_PAID). Fica como falha para reprocessar, nunca ignorado.
        raise exception 'user_not_resolved';
      else
        -- Assinatura: encontra ou cria a partir da tentativa de checkout.
        select s.id into _sub_id from public.subscriptions s where s.provider_subscription_id = _provider_sub;
        if _sub_id is null then
          select * into _checkout from public.billing_checkouts c
          where c.user_id = _uid and c.status in ('pending', 'paid')
            and (_p ->> 'externalReference' is null
                 or _p ->> 'externalReference' !~ '^[0-9a-f-]{36}$'
                 or c.id = (_p ->> 'externalReference')::uuid)
          order by c.created_at desc limit 1;
          if not found then
            raise exception 'checkout_not_found';
          else
            insert into public.subscriptions (user_id, plan_id, checkout_id, provider_subscription_id, status)
            values (_uid, _checkout.plan_id, _checkout.id, _provider_sub, 'pending')
            returning id into _sub_id;
            if _p ->> 'customer' is not null then
              insert into public.asaas_customers (user_id, asaas_customer_id)
              values (_uid, _p ->> 'customer')
              on conflict (user_id) do update set asaas_customer_id = excluded.asaas_customer_id;
            end if;
          end if;
        end if;

        if _sub_id is not null then
          insert into public.payments
            (user_id, subscription_id, provider_payment_id, amount_cents, status, payment_method, due_date)
          values (
            _uid, _sub_id, _p ->> 'id',
            round(coalesce((_p ->> 'value')::numeric, 0) * 100)::int,
            coalesce(_p ->> 'status', _type), _p ->> 'billingType',
            (_p ->> 'dueDate')::date
          )
          on conflict (provider_payment_id) do update
            set status = excluded.status, payment_method = excluded.payment_method,
                due_date = excluded.due_date, amount_cents = excluded.amount_cents;

          select p.* into _plan from public.billing_plans p
          join public.subscriptions s on s.plan_id = p.id where s.id = _sub_id;

          if _type in ('PAYMENT_CONFIRMED', 'PAYMENT_RECEIVED') then
            _period_start := coalesce((_p ->> 'dueDate')::date::timestamptz, now());
            update public.payments set paid_at = coalesce(paid_at, now())
            where provider_payment_id = _p ->> 'id';
            update public.subscriptions s set
              status = 'active',
              current_period_start = greatest(coalesce(s.current_period_start, _period_start), _period_start),
              current_period_end = greatest(
                coalesce(s.current_period_end, _period_start),
                _period_start + private.cycle_interval(_plan.billing_cycle))
            where s.id = _sub_id;
            update public.billing_checkouts c set status = 'paid'
            where c.id = (select checkout_id from public.subscriptions where id = _sub_id) and c.status = 'pending';
          elsif _type = 'PAYMENT_OVERDUE' then
            update public.subscriptions s set status = 'past_due'
            where s.id = _sub_id and s.status = 'active';
          elsif _type in ('PAYMENT_REFUNDED', 'PAYMENT_CHARGEBACK_REQUESTED', 'PAYMENT_CHARGEBACK_DISPUTE') then
            update public.payments set refunded_at = coalesce(refunded_at, now())
            where provider_payment_id = _p ->> 'id';
            update public.subscriptions s set status = 'refunded' where s.id = _sub_id;
          else
            _result := 'processed'; -- só atualiza o registro da cobrança
          end if;

          perform private.sync_subscription_entitlement(_sub_id);
        end if;
      end if;

    -- ----------------------------- Assinaturas ---------------------------
    elsif _type in ('SUBSCRIPTION_DELETED', 'SUBSCRIPTION_INACTIVATED') then
      _p := _evt.payload -> 'subscription';
      update public.subscriptions s set
        status = case when s.status = 'refunded' then s.status else 'canceled' end,
        canceled_at = coalesce(s.canceled_at, now()),
        cancel_at_period_end = true
      where s.provider_subscription_id = _p ->> 'id'
      returning s.id into _sub_id;
      if _sub_id is null then
        _result := 'ignored';
      else
        perform private.sync_subscription_entitlement(_sub_id);
      end if;

    else
      _result := 'ignored';
    end if;

    update public.payment_webhook_events e
       set processing_status = _result, processed_at = now(), error_message = null
     where e.id = _evt.id;

    -- Cliente recém-vinculado: reprocessa cobranças que chegaram antes.
    if _checkout_customer is not null then
      for _pending_event in
        select e.provider_event_id from public.payment_webhook_events e
        where e.processing_status = 'failed'
          and e.payload -> 'payment' ->> 'customer' = _checkout_customer
        order by e.received_at
      loop
        perform public.process_asaas_event(_pending_event);
      end loop;
    end if;
  exception when others then
    update public.payment_webhook_events e
       set processing_status = 'failed', error_message = left(sqlerrm, 500)
     where e.id = _evt.id;
    _result := 'failed';
  end;

  return _result;
end;
$$;

-- Assinaturas canceladas/expiradas no fim do período (chamado pela conciliação).
create or replace function public.expire_billing_periods()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  _count int;
begin
  update public.subscriptions s set status = 'expired'
  where s.status in ('canceled', 'past_due')
    and s.current_period_end is not null
    and s.current_period_end + private.grace_interval() < now();
  get diagnostics _count = row_count;

  update public.user_entitlements e set status = 'revoked'
  where e.status = 'active' and e.expires_at is not null and e.expires_at <= now();
  return _count;
end;
$$;

do $$
declare
  _fn text;
begin
  foreach _fn in array array[
    'private.cycle_interval(public.billing_cycle)',
    'private.grace_interval()',
    'private.resolve_billing_user(text, text, text)',
    'private.sync_subscription_entitlement(uuid)',
    'public.process_asaas_event(text)',
    'public.expire_billing_periods()'
  ] loop
    execute format('revoke execute on function %s from public, anon, authenticated', _fn);
  end loop;
  -- Só as Edge Functions (service_role) processam eventos e expiram períodos.
  execute 'grant execute on function public.process_asaas_event(text) to service_role';
  execute 'grant execute on function public.expire_billing_periods() to service_role';
end $$;
