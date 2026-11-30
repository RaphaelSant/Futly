-- Testes da Etapa 2: locais, partidas, convites, busca e auditoria.
-- Executar com: pnpm db:test  (supabase test db)
begin;
create extension if not exists pgtap with schema extensions;

select plan(22);

-- ---------------------------------------------------------------------
-- Preparação: organizador (A), outro jogador (B) e admin
-- ---------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  ('11111111-1111-1111-1111-111111111111', 'a@test.local', '{"display_name":"Organizador A"}'),
  ('22222222-2222-2222-2222-222222222222', 'b@test.local', '{"display_name":"Jogador B"}'),
  ('33333333-3333-3333-3333-333333333333', 'admin@test.local', '{}');

insert into public.user_roles (user_id, role)
values ('33333333-3333-3333-3333-333333333333', 'admin');

-- Perfil do organizador privado: o nome ainda deve aparecer no card da partida.
update public.profiles set visibility = 'private' where id = '11111111-1111-1111-1111-111111111111';

select is(
  (select count(*)::int from public.cities where state_code = 'RO'),
  52,
  'cidades piloto: 52 municípios de Rondônia'
);
select is(
  (select count(*)::int from public.cities where state_code <> 'RO'),
  0,
  'nenhuma cidade fora de Rondônia'
);

-- ---------------------------------------------------------------------
-- Organizador A
-- ---------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

insert into public.venues (name, address, city_id, latitude, longitude, venue_type)
select 'Arena Teste', 'Rua Teste, 100', id,
       -8.7612, -63.9004, 'society'
from public.cities where slug = 'porto-velho-ro';

select is(
  (select created_by from public.venues where id = (select id from public.venues where name = 'Arena Teste')),
  '11111111-1111-1111-1111-111111111111'::uuid,
  'local registra o criador pela sessão'
);
select is(
  (select moderation_status::text from public.venues where id = (select id from public.venues where name = 'Arena Teste')),
  'approved',
  'local entra aprovado (pós-moderação)'
);
select throws_ok(
  $$ insert into public.venues (name, address, city_id, latitude, longitude, venue_type, moderation_status)
     select 'X', 'Rua X', id, -8.7, -63.9, 'society', 'approved' from public.cities where slug = 'porto-velho-ro' $$,
  '42501', null, 'cliente não escreve moderation_status'
);

insert into public.matches (venue_id, title, modality, starts_at, ends_at, capacity) values
  ((select id from public.venues where name = 'Arena Teste'), 'Pelada pública',
   'society', now() + interval '1 day', now() + interval '1 day 1 hour', 10);
insert into public.matches (venue_id, title, modality, starts_at, ends_at, capacity, visibility) values
  ((select id from public.venues where name = 'Arena Teste'), 'Pelada privada',
   'society', now() + interval '2 days', now() + interval '2 days 1 hour', 10, 'private');

select is(
  (select organizer_id from public.matches where title = 'Pelada pública'),
  '11111111-1111-1111-1111-111111111111'::uuid,
  'organizador vem da sessão'
);
select isnt(
  (select token from public.match_invites where match_id = (select id from public.matches where title = 'Pelada privada')),
  null,
  'convite criado automaticamente e visível ao organizador'
);
select throws_ok(
  $$ insert into public.matches (venue_id, title, modality, starts_at, ends_at, capacity)
     values ((select id from public.venues where name = 'Arena Teste'), 'Passada', 'society', now() - interval '1 hour', now(), 10) $$,
  'P0001', 'FUTLY:match_in_past', 'não cria partida no passado'
);
select throws_ok(
  $$ insert into public.matches (venue_id, title, modality, starts_at, ends_at, capacity)
     values ((select id from public.venues where name = 'Arena Teste'), 'Lotada', 'society', now() + interval '1 day', now() + interval '1 day 1 hour', 1) $$,
  '23514', null, 'capacidade mínima de 2 jogadores'
);
select throws_ok(
  $$ insert into public.matches (venue_id, title, modality, starts_at, ends_at, capacity)
     values ((select id from public.venues where name = 'Arena Teste'), 'Ao contrário', 'society', now() + interval '2 hours', now() + interval '1 hour', 10) $$,
  '23514', null, 'término precisa ser depois do início'
);

-- Busca por proximidade (PostGIS)
select is(
  (select count(*)::int from public.search_matches(_lat => -8.76, _lng => -63.90, _radius_km => 5)
    where venue_name = 'Arena Teste'),
  1,
  'busca no raio encontra só a partida pública'
);
select is(
  (select count(*)::int from public.search_matches(_lat => -12.74, _lng => -60.14, _radius_km => 25)
    where venue_name = 'Arena Teste'),
  0,
  'busca em Vilhena não encontra partida de Porto Velho'
);

-- ---------------------------------------------------------------------
-- Jogador B
-- ---------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

select is(
  (select count(*)::int from public.match_listings where title = 'Pelada privada'),
  0,
  'outro usuário não vê partida privada'
);
select is(
  (select count(*)::int from public.match_invites),
  0,
  'outro usuário não lê tokens de convite'
);
update public.matches set title = 'Invadida' where title = 'Pelada pública';
select is(
  (select title from public.matches where title = 'Pelada pública'),
  'Pelada pública',
  'outro usuário não edita partida alheia'
);

-- ---------------------------------------------------------------------
-- Visitante (sem login)
-- ---------------------------------------------------------------------
reset role;
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';

select is(
  (select organizer_name from public.match_listings where title = 'Pelada pública'),
  'Organizador A',
  'visitante vê partida pública com nome do organizador'
);
select is(
  (select count(*)::int from public.match_listings where title = 'Pelada privada'),
  0,
  'visitante não vê partida privada na listagem'
);
select is(
  (select count(*)::int from public.get_match_by_invite(
    (select token from public.match_invites where match_id = (select id from public.matches where title = 'Pelada privada')))),
  0,
  'visitante não descobre token (RLS em match_invites)'
);

reset role;
select is(
  (select count(*)::int from public.get_match_by_invite(
    (select token from public.match_invites where match_id = (select id from public.matches where title = 'Pelada privada')))),
  1,
  'link de convite abre a partida privada'
);
select is(
  (select count(*)::int from public.get_match_by_invite('token-errado')),
  0,
  'token inválido não abre nada'
);

-- ---------------------------------------------------------------------
-- Cancelamento e auditoria
-- ---------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

update public.matches set status = 'cancelled' where title = 'Pelada pública';
select throws_ok(
  $$ update public.matches set status = 'scheduled' where title = 'Pelada pública' $$,
  'P0001', 'FUTLY:match_not_editable', 'partida cancelada não pode ser reaberta'
);

reset role;
select is(
  (select count(*)::int from public.audit_logs
    where entity_id = (select id from public.matches where title = 'Pelada pública') and action = 'cancel'),
  1,
  'cancelamento registrado na auditoria'
);

select * from finish();
rollback;
