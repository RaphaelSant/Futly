-- =====================================================================
-- FUTLY — Migration 0011: PRO começa no pagamento confirmado
-- =====================================================================
-- O benefício usava a data de vencimento da cobrança como início; com
-- vencimento futuro, quem pagou hoje só teria acesso no vencimento. Agora o
-- acesso começa na confirmação; o fim do período continua vencimento + ciclo.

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
          least(coalesce(_sub.current_period_start, now()), now()), _expires, _status)
  on conflict on constraint user_entitlements_source_unique do update
    set expires_at = excluded.expires_at, status = excluded.status,
        starts_at = least(public.user_entitlements.starts_at, excluded.starts_at);
end;
$$;

revoke execute on function private.sync_subscription_entitlement(uuid) from public, anon, authenticated;
