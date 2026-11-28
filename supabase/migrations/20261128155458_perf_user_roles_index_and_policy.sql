-- =====================================================================
-- FUTLY — Migration 0002: ajustes de performance em user_roles
-- =====================================================================
--  * Índice na FK granted_by (lint 0001_unindexed_foreign_keys): evita
--    varredura completa em user_roles ao excluir/atualizar um auth.users.
--  * Policies de SELECT unificadas (lint 0006_multiple_permissive_policies):
--    uma única policy avaliada por linha em vez de duas. Mesma regra de acesso.
-- =====================================================================

create index user_roles_granted_by_idx on public.user_roles (granted_by);

drop policy "user_roles: usuário vê os próprios papéis" on public.user_roles;
drop policy "user_roles: admin vê todos" on public.user_roles;

create policy "user_roles: usuário vê os próprios papéis; admin vê todos"
  on public.user_roles for select
  to authenticated
  using (
    user_id = (select auth.uid())
    or (select public.is_admin())
  );
