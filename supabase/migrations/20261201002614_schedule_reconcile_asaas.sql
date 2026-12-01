-- Agenda a conciliação do Asaas (Edge Function reconcile-asaas) de hora em hora.
-- A URL do projeto e o segredo ficam no Vault, nunca nesta migração:
--   select vault.create_secret('https://<projeto>.supabase.co', 'project_url');
--   select vault.create_secret('<RECONCILE_CRON_SECRET>', 'reconcile_cron_secret');
-- Enquanto os dois segredos não existirem, o job roda e não faz nada.

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

-- O schema private já existe (com USAGE para as políticas de RLS); a proteção
-- aqui é o revoke de EXECUTE na função, mais abaixo.

create or replace function private.invoke_reconcile_asaas()
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  _url    text;
  _secret text;
begin
  select decrypted_secret into _url
    from vault.decrypted_secrets where name = 'project_url';
  select decrypted_secret into _secret
    from vault.decrypted_secrets where name = 'reconcile_cron_secret';

  if _url is null or _secret is null then
    return null;
  end if;

  return net.http_post(
    url     := rtrim(_url, '/') || '/functions/v1/reconcile-asaas',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', _secret
    ),
    body    := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
end;
$$;

revoke all on function private.invoke_reconcile_asaas() from public, anon, authenticated;

-- Idempotente: reagendar com o mesmo nome substitui o job.
select cron.schedule(
  'reconcile-asaas-hourly',
  '7 * * * *',
  $$select private.invoke_reconcile_asaas()$$
);
