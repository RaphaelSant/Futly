-- externalReference vem do Asaas: um valor que não seja UUID válido fazia o cast ::uuid
-- lançar erro e o evento falhar em toda nova tentativa. private.try_uuid devolve null
-- nesses casos, e resolve_billing_user/process_asaas_event passam a usá-lo.

create or replace function private.try_uuid(_value text)
returns uuid
language plpgsql
immutable
set search_path = ''
as $$
begin
  if _value is null
     or _value !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return null;
  end if;
  return _value::uuid;
end;
$$;

revoke all on function private.try_uuid(text) from public, anon, authenticated;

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
  if private.try_uuid(_external_reference) is not null then
    select c.user_id into _uid from public.billing_checkouts c where c.id = private.try_uuid(_external_reference);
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
         or c.id = private.try_uuid(_p ->> 'externalReference')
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
            and (private.try_uuid(_p ->> 'externalReference') is null
                 or c.id = private.try_uuid(_p ->> 'externalReference'))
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
