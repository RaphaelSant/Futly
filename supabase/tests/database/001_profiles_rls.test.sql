-- Testes de RLS da fundação: perfis, cidades e papéis.
-- Executar com: pnpm db:test  (supabase test db)
begin;
create extension if not exists pgtap with schema extensions;

select plan(26);

-- ---------------------------------------------------------------------
-- Preparação: três usuários (A público, B privado, admin)
-- ---------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  ('11111111-1111-1111-1111-111111111111', 'a@test.local', '{"display_name":"Jogador A"}'),
  ('22222222-2222-2222-2222-222222222222', 'b@test.local', '{"display_name":"Jogador B"}'),
  ('33333333-3333-3333-3333-333333333333', 'admin@test.local', '{}');

insert into public.user_roles (user_id, role)
values ('33333333-3333-3333-3333-333333333333', 'admin');

update public.profiles set visibility = 'public' where id = '11111111-1111-1111-1111-111111111111';
update public.profiles set visibility = 'private' where id = '22222222-2222-2222-2222-222222222222';

insert into public.cities (id, name, state_code, slug, is_active) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'Cidade Ativa', 'SP', 'cidade-ativa-sp', true),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'Cidade Inativa', 'SP', 'cidade-inativa-sp', false);

-- Trigger de criação de perfil
select is(
  (select display_name from public.profiles where id = '11111111-1111-1111-1111-111111111111'),
  'Jogador A',
  'trigger cria perfil com display_name do metadata'
);
select is(
  (select display_name from public.profiles where id = '33333333-3333-3333-3333-333333333333'),
  'Jogador',
  'trigger usa nome padrão quando metadata não informa'
);
select matches(
  (select username from public.profiles where id = '33333333-3333-3333-3333-333333333333'),
  '^jogador_[a-f0-9]{12}$',
  'trigger gera username provisório válido'
);

-- Colisão de username provisório: UUIDs com os mesmos 12 primeiros hex
insert into auth.users (id, email) values
  ('44444444-4444-4444-0000-000000000001', 'c1@test.local'),
  ('44444444-4444-4444-0000-000000000002', 'c2@test.local');
select is(
  (select count(distinct username) from public.profiles
    where id in ('44444444-4444-4444-0000-000000000001', '44444444-4444-4444-0000-000000000002')),
  2::bigint,
  'trigger resolve colisão de username provisório'
);
select matches(
  (select username from public.profiles where id = '44444444-4444-4444-0000-000000000002'),
  '^jogador_[a-f0-9]{12}$',
  'username provisório gerado após colisão é válido'
);

-- RLS habilitado
select ok((select relrowsecurity from pg_class where oid = 'public.profiles'::regclass), 'RLS ativo em profiles');
select ok((select relrowsecurity from pg_class where oid = 'public.cities'::regclass), 'RLS ativo em cities');
select ok((select relrowsecurity from pg_class where oid = 'public.user_roles'::regclass), 'RLS ativo em user_roles');

-- ---------------------------------------------------------------------
-- Visitante anônimo
-- ---------------------------------------------------------------------
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';

select is((select count(*)::int from public.profiles), 1, 'anônimo vê apenas perfis públicos');
select is((select count(*)::int from public.cities where slug like 'cidade-%'), 1, 'anônimo vê apenas cidades ativas');
select throws_ok(
  $$ insert into public.cities (name, state_code, slug) values ('X', 'SP', 'x-sp') $$,
  '42501', null, 'anônimo não cria cidade'
);

-- ---------------------------------------------------------------------
-- Usuário A (autenticado comum)
-- ---------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select is(
  (select count(*)::int from public.profiles where id = '22222222-2222-2222-2222-222222222222'),
  0,
  'usuário não vê perfil privado de outro usuário'
);
select is(
  (select count(*)::int from public.profiles where id = '33333333-3333-3333-3333-333333333333'),
  1,
  'usuário autenticado vê perfil com visibilidade authenticated'
);

update public.profiles set bio = 'Camisa 10' where id = '11111111-1111-1111-1111-111111111111';
select is(
  (select bio from public.profiles where id = '11111111-1111-1111-1111-111111111111'),
  'Camisa 10',
  'usuário atualiza o próprio perfil'
);

update public.profiles set bio = 'hackeado' where id = '33333333-3333-3333-3333-333333333333';
reset role;
select isnt(
  (select coalesce(bio, '') from public.profiles where id = '33333333-3333-3333-3333-333333333333'),
  'hackeado',
  'usuário não altera perfil de outro usuário'
);

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select throws_ok(
  $$ update public.profiles set created_at = now() - interval '1 year'
     where id = '11111111-1111-1111-1111-111111111111' $$,
  '42501', null, 'usuário não altera colunas protegidas (created_at)'
);
select throws_ok(
  $$ update public.profiles set id = gen_random_uuid()
     where id = '11111111-1111-1111-1111-111111111111' $$,
  '42501', null, 'usuário não altera o id do perfil'
);
select throws_ok(
  $$ insert into public.profiles (id, display_name, username)
     values ('22222222-2222-2222-2222-222222222222', 'Fake', 'fake_user') $$,
  '42501', null, 'usuário não insere perfil diretamente'
);
select throws_ok(
  $$ delete from public.profiles where id = '11111111-1111-1111-1111-111111111111' $$,
  '42501', null, 'usuário não exclui perfil diretamente'
);
select throws_ok(
  $$ update public.profiles set username = 'Inválido!' where id = '11111111-1111-1111-1111-111111111111' $$,
  '23514', null, 'constraint de formato do username é aplicada'
);
select throws_ok(
  $$ update public.profiles set avatar_path = '22222222-2222-2222-2222-222222222222/x.png'
     where id = '11111111-1111-1111-1111-111111111111' $$,
  '23514', null, 'avatar_path precisa estar na pasta do próprio usuário'
);

-- Escalonamento de privilégio
select throws_ok(
  $$ insert into public.user_roles (user_id, role) values ('11111111-1111-1111-1111-111111111111', 'admin') $$,
  '42501', null, 'usuário não concede papel admin a si mesmo'
);
select is(private.is_admin(), false, 'usuário comum não é admin');
select is(public.is_username_available('jogador_a'), true, 'username livre está disponível');

-- ---------------------------------------------------------------------
-- Administrador
-- ---------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';

select is(private.is_admin(), true, 'admin é reconhecido por user_roles');
select is(
  (select count(*)::int from public.profiles),
  3,
  'admin vê todos os perfis, inclusive privados'
);

select * from finish();
rollback;
