-- =====================================================================
-- FUTLY — Migration 0004: helpers de papel fora da API pública
-- =====================================================================
-- Lints 0028/0029 (security definer executável por anon/authenticated):
-- has_role() e is_admin() ficavam em `public`, logo expostas em
-- /rest/v1/rpc/*. Elas existem só para as policies de RLS.
--
-- Não basta revogar EXECUTE de anon: as policies de leitura de `cities` e
-- `profiles` valem para anon e chamam is_admin(); sem EXECUTE a leitura
-- pública quebraria com "permission denied for function".
--
-- Solução: mover para o schema `private`, que não é exposto pelo PostgREST.
-- anon/authenticated mantêm EXECUTE (necessário para avaliar as policies),
-- mas não conseguem mais chamar as funções pela API.
-- =====================================================================

create schema if not exists private;

revoke all on schema private from public;
grant usage on schema private to anon, authenticated, service_role;

-- ---------------------------------------------------------------------
-- Funções
-- ---------------------------------------------------------------------
create or replace function private.has_role(_role public.platform_role)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles ur
    where ur.user_id = (select auth.uid())
      and ur.role = _role
  );
$$;

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_role('admin'::public.platform_role);
$$;

revoke execute on function private.has_role(public.platform_role) from public;
revoke execute on function private.is_admin() from public;
grant execute on function private.has_role(public.platform_role) to anon, authenticated, service_role;
grant execute on function private.is_admin() to anon, authenticated, service_role;

-- ---------------------------------------------------------------------
-- Policies: mesma regra de acesso, apontando para private.is_admin()
-- ---------------------------------------------------------------------
drop policy "user_roles: usuário vê os próprios papéis; admin vê todos" on public.user_roles;
create policy "user_roles: usuário vê os próprios papéis; admin vê todos"
  on public.user_roles for select
  to authenticated
  using (
    user_id = (select auth.uid())
    or (select private.is_admin())
  );

drop policy "cities: leitura de cidades ativas" on public.cities;
create policy "cities: leitura de cidades ativas"
  on public.cities for select
  to anon, authenticated
  using (is_active or (select private.is_admin()));

drop policy "cities: admin insere" on public.cities;
create policy "cities: admin insere"
  on public.cities for insert
  to authenticated
  with check ((select private.is_admin()));

drop policy "cities: admin atualiza" on public.cities;
create policy "cities: admin atualiza"
  on public.cities for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

drop policy "profiles: leitura conforme visibilidade" on public.profiles;
create policy "profiles: leitura conforme visibilidade"
  on public.profiles for select
  to anon, authenticated
  using (
    visibility = 'public'
    or (visibility = 'authenticated' and (select auth.uid()) is not null)
    or id = (select auth.uid())
    or (select private.is_admin())
  );

-- ---------------------------------------------------------------------
-- Remove as versões públicas (sem dependentes após recriar as policies)
-- ---------------------------------------------------------------------
drop function public.is_admin();
drop function public.has_role(public.platform_role);
