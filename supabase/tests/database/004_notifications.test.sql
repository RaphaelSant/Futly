-- Testes das notificações dentro do app.
-- Executar com: pnpm db:test  (supabase test db)
begin;
create extension if not exists pgtap with schema extensions;

select plan(12);

insert into auth.users (id, email, raw_user_meta_data) values
  ('10000000-0000-0000-0000-000000000000', 'o@test.local', '{"display_name":"Organizador"}'),
  ('a0000000-0000-0000-0000-000000000000', 'a@test.local', '{"display_name":"Jogador A"}'),
  ('b0000000-0000-0000-0000-000000000000', 'b@test.local', '{"display_name":"Jogador B"}');

insert into public.venues (name, address, city_id, latitude, longitude, venue_type, created_by)
select 'Arena Avisos', 'Rua Teste, 4', id, -8.76, -63.90, 'society',
       '10000000-0000-0000-0000-000000000000'
from public.cities where slug = 'porto-velho-ro';

insert into public.matches (organizer_id, venue_id, title, modality, starts_at, ends_at, capacity)
select '10000000-0000-0000-0000-000000000000', v.id, 'Pelada avisos', 'society',
       now() + interval '1 day', now() + interval '1 day 1 hour', 2
from public.venues v where v.name = 'Arena Avisos';

create temporary table ids as
select (select id from public.matches where title = 'Pelada avisos') as m;
grant select on ids to authenticated;

-- A e B confirmados; organizador lota a partida e entra na fila
set local role authenticated;
set local request.jwt.claims = '{"sub":"a0000000-0000-0000-0000-000000000000","role":"authenticated"}';
select public.join_match((select m from ids));
set local request.jwt.claims = '{"sub":"b0000000-0000-0000-0000-000000000000","role":"authenticated"}';
select public.join_match((select m from ids));
set local request.jwt.claims = '{"sub":"10000000-0000-0000-0000-000000000000","role":"authenticated"}';
select public.join_match((select m from ids));

-- B desiste: o organizador (na fila) é promovido e avisado
set local request.jwt.claims = '{"sub":"b0000000-0000-0000-0000-000000000000","role":"authenticated"}';
select public.leave_match((select m from ids));

set local request.jwt.claims = '{"sub":"10000000-0000-0000-0000-000000000000","role":"authenticated"}';
select is(
  (select type from public.notifications where match_id = (select m from ids)),
  'promoted_from_waitlist', 'promovido da fila recebe aviso'
);
select is(
  (select count(*)::int from public.notifications),
  1, 'usuário só vê as próprias notificações'
);
select throws_ok(
  $$ insert into public.notifications (user_id, type, title, body)
     values ('a0000000-0000-0000-0000-000000000000', 'match_updated', 'x', 'y') $$,
  '42501', null, 'cliente não cria notificação'
);
select throws_ok(
  $$ update public.notifications set title = 'alterado' $$,
  '42501', null, 'cliente não altera o texto da notificação'
);
update public.notifications set read_at = now();
select isnt(
  (select read_at from public.notifications where match_id = (select m from ids)),
  null, 'usuário marca a própria notificação como lida'
);

-- Organizador muda o horário: A é avisado; quem fez a mudança não
update public.matches set starts_at = starts_at + interval '1 hour', ends_at = ends_at + interval '1 hour'
where id = (select m from ids);
select is(
  (select count(*)::int from public.notifications where type = 'match_updated'),
  0, 'quem alterou a partida não recebe aviso da própria mudança'
);

set local request.jwt.claims = '{"sub":"a0000000-0000-0000-0000-000000000000","role":"authenticated"}';
select is(
  (select count(*)::int from public.notifications where type = 'match_updated'),
  1, 'inscrito é avisado da mudança de horário'
);
update public.notifications set read_at = now() where user_id = 'b0000000-0000-0000-0000-000000000000';
reset role;
select is(
  (select count(*)::int from public.notifications
    where user_id = 'b0000000-0000-0000-0000-000000000000' and read_at is not null),
  0, 'ninguém marca notificação de outro usuário'
);
select is(
  (select count(*)::int from public.notifications
    where user_id = 'b0000000-0000-0000-0000-000000000000' and type = 'match_updated'),
  0, 'quem desistiu não recebe aviso de alteração'
);

-- Times montados avisam os jogadores
set local role authenticated;
set local request.jwt.claims = '{"sub":"10000000-0000-0000-0000-000000000000","role":"authenticated"}';
select public.generate_teams((select m from ids), 2, 'draw');
reset role;
select is(
  (select count(*)::int from public.notifications
    where match_id = (select m from ids) and type = 'teams_ready'),
  1, 'jogador escalado recebe "times definidos" (organizador não)'
);
set local role authenticated;
set local request.jwt.claims = '{"sub":"10000000-0000-0000-0000-000000000000","role":"authenticated"}';
select public.generate_teams((select m from ids), 2, 'draw');
reset role;
select is(
  (select count(*)::int from public.notifications
    where match_id = (select m from ids) and type = 'teams_ready'),
  1, 'refazer os times não acumula avisos não lidos'
);

-- Cancelamento
set local role authenticated;
set local request.jwt.claims = '{"sub":"10000000-0000-0000-0000-000000000000","role":"authenticated"}';
update public.matches set status = 'cancelled' where id = (select m from ids);
reset role;
select is(
  (select count(*)::int from public.notifications
    where match_id = (select m from ids) and type = 'match_cancelled'),
  1, 'cancelamento avisa os inscritos'
);

select * from finish();
rollback;
