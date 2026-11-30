-- Testes da Etapa 3: inscrições, lista de espera, check-in e times.
-- Executar com: pnpm db:test  (supabase test db)
begin;
create extension if not exists pgtap with schema extensions;

select plan(32);

-- ---------------------------------------------------------------------
-- Preparação: organizador (O), jogadores A, B, C e um usuário de fora (X)
-- ---------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  ('10000000-0000-0000-0000-000000000000', 'o@test.local', '{"display_name":"Organizador"}'),
  ('a0000000-0000-0000-0000-000000000000', 'a@test.local', '{"display_name":"Jogador A"}'),
  ('b0000000-0000-0000-0000-000000000000', 'b@test.local', '{"display_name":"Jogador B"}'),
  ('c0000000-0000-0000-0000-000000000000', 'c@test.local', '{"display_name":"Jogador C"}'),
  ('e0000000-0000-0000-0000-000000000000', 'x@test.local', '{"display_name":"Jogador X"}');

insert into public.venues (name, address, city_id, latitude, longitude, venue_type, created_by)
select 'Arena Etapa 3', 'Rua Teste, 3', id, -8.76, -63.90, 'society',
       '10000000-0000-0000-0000-000000000000'
from public.cities where slug = 'porto-velho-ro';

insert into public.matches (organizer_id, venue_id, title, modality, starts_at, ends_at, capacity)
select '10000000-0000-0000-0000-000000000000', v.id, 'Pelada 2 vagas', 'society',
       now() + interval '1 day', now() + interval '1 day 1 hour', 2
from public.venues v where v.name = 'Arena Etapa 3';

insert into public.matches (organizer_id, venue_id, title, modality, starts_at, ends_at, capacity, visibility)
select '10000000-0000-0000-0000-000000000000', v.id, 'Pelada privada E3', 'society',
       now() + interval '2 days', now() + interval '2 days 1 hour', 10, 'private'
from public.venues v where v.name = 'Arena Etapa 3';

insert into public.matches (organizer_id, venue_id, title, modality, starts_at, ends_at, capacity)
select '10000000-0000-0000-0000-000000000000', v.id, 'Pelada começando', 'society',
       now() + interval '1 hour', now() + interval '2 hours', 10
from public.venues v where v.name = 'Arena Etapa 3';

-- Simula uma partida que já começou (o trigger impede datas passadas pelo cliente).
alter table public.matches disable trigger matches_validate;
update public.matches set starts_at = now() - interval '5 minutes' where title = 'Pelada começando';
alter table public.matches enable trigger matches_validate;

create temporary table ids as
select
  (select id from public.matches where title = 'Pelada 2 vagas') as m,
  (select id from public.matches where title = 'Pelada privada E3') as priv,
  (select id from public.matches where title = 'Pelada começando') as started,
  (select token from public.match_invites i join public.matches m on m.id = i.match_id
    where m.title = 'Pelada privada E3') as token;
grant select on ids to anon, authenticated;

-- ---------------------------------------------------------------------
-- Visitante não se inscreve
-- ---------------------------------------------------------------------
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select throws_ok(
  $$ select * from public.join_match((select m from ids)) $$,
  '42501', null, 'visitante não chama join_match'
);
reset role;

-- ---------------------------------------------------------------------
-- Vagas e lista de espera
-- ---------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"a0000000-0000-0000-0000-000000000000","role":"authenticated"}';
select is(
  (select result_status::text from public.join_match((select m from ids))),
  'confirmed', 'A entra confirmado'
);
select is(
  (select result_status::text from public.join_match((select m from ids))),
  'confirmed', 'segunda inscrição de A é idempotente'
);
select is(
  (select count(*)::int from public.match_participants where match_id = (select m from ids)),
  1, 'A não fica duplicado'
);
select throws_ok(
  $$ insert into public.match_participants (match_id, user_id, status)
     values ((select m from ids), 'a0000000-0000-0000-0000-000000000000', 'confirmed') $$,
  '42501', null, 'cliente não insere inscrição direto na tabela'
);

set local request.jwt.claims = '{"sub":"b0000000-0000-0000-0000-000000000000","role":"authenticated"}';
select is(
  (select result_status::text from public.join_match((select m from ids))),
  'confirmed', 'B pega a última vaga'
);

set local request.jwt.claims = '{"sub":"c0000000-0000-0000-0000-000000000000","role":"authenticated"}';
select results_eq(
  $$ select result_status::text, waitlist_position from public.join_match((select m from ids)) $$,
  $$ values ('waitlisted'::text, 1) $$,
  'C vai para a lista de espera na posição 1'
);
select results_eq(
  $$ select confirmed_count, waitlist_count, my_status::text
     from public.match_listings where id = (select m from ids) $$,
  $$ values (2, 1, 'waitlisted'::text) $$,
  'listagem mostra vagas ocupadas, fila e o status do usuário'
);
select is(
  (select count(*)::int from public.match_participant_listings where match_id = (select m from ids)),
  3, 'usuário logado vê a lista de participantes'
);

reset role;
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select is(
  (select count(*)::int from public.match_participant_listings where match_id = (select m from ids)),
  0, 'visitante não vê nomes dos participantes'
);
select is(
  (select confirmed_count from public.match_listings where id = (select m from ids)),
  2, 'visitante vê a contagem de vagas'
);
reset role;

-- ---------------------------------------------------------------------
-- Desistência e promoção
-- ---------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"a0000000-0000-0000-0000-000000000000","role":"authenticated"}';
select lives_ok($$ select public.leave_match((select m from ids)) $$, 'A desiste');
select is(
  (select status::text from public.match_participants
    where match_id = (select m from ids) and user_id = 'c0000000-0000-0000-0000-000000000000'),
  'confirmed', 'C é promovido da lista de espera'
);
select isnt(
  (select cancelled_at from public.match_participants
    where match_id = (select m from ids) and user_id = 'a0000000-0000-0000-0000-000000000000'),
  null, 'horário da desistência fica registrado'
);
select throws_ok(
  $$ select public.leave_match((select m from ids)) $$,
  'P0001', 'FUTLY:not_registered', 'não desiste duas vezes'
);
select is(
  (select result_status::text from public.join_match((select m from ids))),
  'waitlisted', 'A volta, mas a partida está cheia: lista de espera'
);

-- ---------------------------------------------------------------------
-- Capacidade alterada pelo organizador
-- ---------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"10000000-0000-0000-0000-000000000000","role":"authenticated"}';
select throws_ok(
  $$ update public.matches set capacity = 1 where id = (select m from ids) $$,
  'P0001', 'FUTLY:capacity_below_confirmed', 'não reduz vagas abaixo dos confirmados'
);
update public.matches set capacity = 3 where id = (select m from ids);
select is(
  (select status::text from public.match_participants
    where match_id = (select m from ids) and user_id = 'a0000000-0000-0000-0000-000000000000'),
  'confirmed', 'aumentar vagas promove a lista de espera'
);

-- ---------------------------------------------------------------------
-- Check-in
-- ---------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"b0000000-0000-0000-0000-000000000000","role":"authenticated"}';
select throws_ok(
  $$ select public.set_participant_presence((select m from ids), 'c0000000-0000-0000-0000-000000000000', 'checked_in') $$,
  'P0001', 'FUTLY:not_organizer', 'jogador não faz check-in de outro'
);

set local request.jwt.claims = '{"sub":"10000000-0000-0000-0000-000000000000","role":"authenticated"}';
select lives_ok(
  $$ select public.set_participant_presence((select m from ids), 'b0000000-0000-0000-0000-000000000000', 'checked_in') $$,
  'organizador faz check-in de B'
);
select throws_ok(
  $$ select public.generate_teams((select m from ids), 2, 'draw') $$,
  'P0001', 'FUTLY:not_enough_players', 'com check-in feito, só os presentes contam para os times'
);
select lives_ok(
  $$ select public.set_participant_presence((select m from ids), 'c0000000-0000-0000-0000-000000000000', 'checked_in') $$,
  'organizador faz check-in de C'
);
select lives_ok(
  $$ select public.set_participant_presence((select m from ids), 'a0000000-0000-0000-0000-000000000000', 'checked_in') $$,
  'organizador faz check-in de A'
);

-- ---------------------------------------------------------------------
-- Times
-- ---------------------------------------------------------------------
select lives_ok($$ select public.generate_teams((select m from ids), 2, 'draw') $$, 'sorteio de 2 times');
select results_eq(
  $$ select count(*)::int, count(distinct user_id)::int from public.team_members
     where match_id = (select m from ids) $$,
  $$ values (3, 3) $$,
  'sorteio coloca todos os presentes, sem repetir jogador'
);
select results_eq(
  $$ select array_agg(n order by n) from (
       select count(*)::int as n from public.team_members
       where match_id = (select m from ids) group by team_id) t $$,
  $$ values (array[1, 2]) $$,
  'sorteio equilibra o tamanho dos times'
);

select lives_ok($$ select public.generate_teams((select m from ids), 2, 'arrival_order') $$, 'ordem de chegada');
select results_eq(
  $$ select count(tm.id)::int from public.teams t
     left join public.team_members tm on tm.team_id = t.id
     where t.match_id = (select m from ids) group by t.position order by t.position $$,
  $$ values (2), (1) $$,
  'ordem de chegada preenche o Time A antes do Time B'
);
select throws_ok(
  $$ insert into public.team_members (team_id, match_id, user_id)
     select id, match_id, 'a0000000-0000-0000-0000-000000000000' from public.teams
     where match_id = (select m from ids) and position = 2 $$,
  '42501', null, 'cliente não escreve escalação direto'
);

-- ---------------------------------------------------------------------
-- Partida privada e prazo
-- ---------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"e0000000-0000-0000-0000-000000000000","role":"authenticated"}';
select throws_ok(
  $$ select * from public.join_match((select priv from ids)) $$,
  'P0001', 'FUTLY:invite_required', 'partida privada exige o token do convite'
);
select is(
  (select result_status::text from public.join_match((select priv from ids), (select token from ids))),
  'confirmed', 'com o token, X entra na partida privada'
);
select throws_ok(
  $$ select * from public.join_match((select started from ids)) $$,
  'P0001', 'FUTLY:registration_closed', 'inscrição fecha no horário de início'
);

select * from finish();
rollback;
