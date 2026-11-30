-- Testes da Etapa 4: súmula, finalização, estatísticas recalculáveis e rankings.
-- Executar com: pnpm db:test  (supabase test db)
begin;
create extension if not exists pgtap with schema extensions;

select plan(25);

-- ---------------------------------------------------------------------
-- Preparação: organizador O, jogadores A, B (Time A) e C, D (Time B), X de fora
-- ---------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  ('10000000-0000-0000-0000-000000000000', 'o@test.local', '{"display_name":"Organizador"}'),
  ('a0000000-0000-0000-0000-000000000000', 'a@test.local', '{"display_name":"Jogador A"}'),
  ('b0000000-0000-0000-0000-000000000000', 'b@test.local', '{"display_name":"Jogador B"}'),
  ('c0000000-0000-0000-0000-000000000000', 'c@test.local', '{"display_name":"Jogador C"}'),
  ('d0000000-0000-0000-0000-000000000000', 'd@test.local', '{"display_name":"Jogador D"}'),
  ('e0000000-0000-0000-0000-000000000000', 'x@test.local', '{"display_name":"Jogador X"}');

insert into public.venues (name, address, city_id, latitude, longitude, venue_type, created_by)
select 'Arena Súmula', 'Rua Teste, 5', id, -8.76, -63.90, 'society',
       '10000000-0000-0000-0000-000000000000'
from public.cities where slug = 'porto-velho-ro';

insert into public.matches (organizer_id, venue_id, title, modality, starts_at, ends_at, capacity)
select '10000000-0000-0000-0000-000000000000', v.id, t.title, 'society',
       now() + interval '1 day', now() + interval '1 day 1 hour', 10
from public.venues v, (values ('Pelada súmula'), ('Pelada futura')) as t(title)
where v.name = 'Arena Súmula';

create temporary table ids as
select (select id from public.matches where title = 'Pelada súmula') as m,
       (select id from public.matches where title = 'Pelada futura') as future;
grant select on ids to anon, authenticated;

-- Inscrições (antes do início)
set local role authenticated;
set local request.jwt.claims = '{"sub":"a0000000-0000-0000-0000-000000000000","role":"authenticated"}';
select public.join_match((select m from ids));
set local request.jwt.claims = '{"sub":"b0000000-0000-0000-0000-000000000000","role":"authenticated"}';
select public.join_match((select m from ids));
set local request.jwt.claims = '{"sub":"c0000000-0000-0000-0000-000000000000","role":"authenticated"}';
select public.join_match((select m from ids));
set local request.jwt.claims = '{"sub":"d0000000-0000-0000-0000-000000000000","role":"authenticated"}';
select public.join_match((select m from ids));
set local request.jwt.claims = '{"sub":"a0000000-0000-0000-0000-000000000000","role":"authenticated"}';
select public.join_match((select future from ids));

-- Times manuais: A e B no Time A; C e D no Time B
set local request.jwt.claims = '{"sub":"10000000-0000-0000-0000-000000000000","role":"authenticated"}';
select public.generate_teams((select m from ids), 2, 'manual');
select public.assign_team_member((select m from ids), 'a0000000-0000-0000-0000-000000000000',
  (select id from public.teams where match_id = (select m from ids) and position = 1));
select public.assign_team_member((select m from ids), 'b0000000-0000-0000-0000-000000000000',
  (select id from public.teams where match_id = (select m from ids) and position = 1));
select public.assign_team_member((select m from ids), 'c0000000-0000-0000-0000-000000000000',
  (select id from public.teams where match_id = (select m from ids) and position = 2));
select public.assign_team_member((select m from ids), 'd0000000-0000-0000-0000-000000000000',
  (select id from public.teams where match_id = (select m from ids) and position = 2));
reset role;

-- A partida começa (o trigger impede datas passadas pelo cliente).
alter table public.matches disable trigger matches_validate;
update public.matches set starts_at = now() - interval '30 minutes', ends_at = now() + interval '30 minutes'
where id = (select m from ids);
alter table public.matches enable trigger matches_validate;

-- ---------------------------------------------------------------------
-- Súmula: permissões
-- ---------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"a0000000-0000-0000-0000-000000000000","role":"authenticated"}';
select throws_ok(
  $$ select public.record_match_event((select m from ids), 'goal', 'a0000000-0000-0000-0000-000000000000') $$,
  'P0001', 'FUTLY:not_organizer', 'jogador não registra lance'
);
select throws_ok(
  $$ insert into public.match_events (match_id, event_type, player_id)
     values ((select m from ids), 'goal', 'a0000000-0000-0000-0000-000000000000') $$,
  '42501', null, 'cliente não escreve na súmula direto'
);

set local request.jwt.claims = '{"sub":"10000000-0000-0000-0000-000000000000","role":"authenticated"}';
select throws_ok(
  $$ select public.record_match_event((select future from ids), 'goal', 'a0000000-0000-0000-0000-000000000000') $$,
  'P0001', 'FUTLY:match_not_started', 'não registra lance antes do início'
);
select throws_ok(
  $$ select public.record_match_event((select m from ids), 'goal', 'e0000000-0000-0000-0000-000000000000') $$,
  'P0001', 'FUTLY:not_eligible', 'só jogadores da partida entram na súmula'
);

-- Lances: gol de A com assistência de B, gol de C, caneta de A em C, defesa de D
select public.record_match_event((select m from ids), 'goal',
  'a0000000-0000-0000-0000-000000000000', 'b0000000-0000-0000-0000-000000000000', 10);
select public.record_match_event((select m from ids), 'goal', 'c0000000-0000-0000-0000-000000000000', null, 20);
select public.record_match_event((select m from ids), 'nutmeg',
  'a0000000-0000-0000-0000-000000000000', 'c0000000-0000-0000-0000-000000000000', 25);
select public.record_match_event((select m from ids), 'save', 'd0000000-0000-0000-0000-000000000000');

select throws_ok(
  $$ select public.finalize_match((select m from ids)) $$,
  'P0001', 'FUTLY:score_required', 'com 2 times, finalizar exige o placar'
);

-- ---------------------------------------------------------------------
-- Finalização e projeção
-- ---------------------------------------------------------------------
select lives_ok($$ select public.finalize_match((select m from ids), 2, 1) $$, 'organizador finaliza 2 x 1');
select is(
  (select status::text from public.matches where id = (select m from ids)),
  'finished', 'partida fica encerrada'
);
select results_eq(
  $$ select goals::int, outcome, points::int, nutmegs::int from public.player_match_stats
     where match_id = (select m from ids) and user_id = 'a0000000-0000-0000-0000-000000000000' $$,
  $$ values (1, 'win'::text, 3, 1) $$,
  'A: 1 gol, vitória, 3 pontos e 1 caneta'
);
select is(
  (select assists::int from public.player_match_stats
    where match_id = (select m from ids) and user_id = 'b0000000-0000-0000-0000-000000000000'),
  1, 'assistência vem do gol com "assistência de"'
);
select results_eq(
  $$ select outcome, nutmegs_suffered::int from public.player_match_stats
     where match_id = (select m from ids) and user_id = 'c0000000-0000-0000-0000-000000000000' $$,
  $$ values ('loss'::text, 1) $$,
  'C: derrota e 1 caneta sofrida'
);
select throws_ok(
  $$ select public.record_match_event((select m from ids), 'save', 'd0000000-0000-0000-0000-000000000000') $$,
  'P0001', 'FUTLY:match_finished', 'partida encerrada não aceita lances novos'
);
select throws_ok(
  $$ update public.matches set status = 'scheduled' where id = (select m from ids) $$,
  'P0001', 'FUTLY:match_not_editable', 'cliente não reabre partida por update direto'
);

set local request.jwt.claims = '{"sub":"a0000000-0000-0000-0000-000000000000","role":"authenticated"}';
select is(
  (select count(*)::int from public.notifications where type = 'result_published'),
  1, 'jogador recebe aviso do resultado'
);
select results_eq(
  $$ select matches_played, wins, goals from public.get_player_stats('a0000000-0000-0000-0000-000000000000') $$,
  $$ values (1, 1, 1) $$,
  'estatísticas do jogador somam a partida'
);
select results_eq(
  $$ select display_name, value from public.get_rankings('goals')
     where user_id = 'a0000000-0000-0000-0000-000000000000' $$,
  $$ values ('Jogador A'::text, 1::numeric) $$,
  'artilharia mostra o jogador'
);
select is(
  (select count(*)::int from public.get_rankings('win_rate')
    where user_id = 'a0000000-0000-0000-0000-000000000000'),
  0, 'aproveitamento exige mínimo de 3 partidas'
);
select throws_ok(
  $$ select * from public.get_rankings('dribles') $$,
  'P0001', 'FUTLY:invalid_metric', 'métrica inválida é recusada'
);

-- ---------------------------------------------------------------------
-- Reabertura e correção
-- ---------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"10000000-0000-0000-0000-000000000000","role":"authenticated"}';
select throws_ok(
  $$ select public.reopen_match((select m from ids), '') $$,
  'P0001', 'FUTLY:reason_required', 'reabrir exige motivo'
);
select public.reopen_match((select m from ids), 'Gol de A foi impedimento');
select is(
  (select count(*)::int from public.player_match_stats where match_id = (select m from ids)),
  0, 'reabrir apaga a projeção da partida'
);
select public.void_match_event(
  (select id from public.match_events where match_id = (select m from ids)
     and event_type = 'goal' and player_id = 'a0000000-0000-0000-0000-000000000000'),
  'Impedimento');
select public.finalize_match((select m from ids), 1, 1);
select results_eq(
  $$ select goals::int, outcome from public.player_match_stats
     where match_id = (select m from ids) and user_id = 'a0000000-0000-0000-0000-000000000000' $$,
  $$ values (0, 'draw'::text) $$,
  'recalcular após correção: gol anulado e empate'
);
reset role;
select is(
  (select count(*)::int from public.audit_logs
    where entity_id = (select m from ids) and action in ('finalized', 'reopened', 'event_voided')),
  4, 'finalizações, reabertura e anulação ficam na auditoria'
);

-- ---------------------------------------------------------------------
-- Visitante e privacidade
-- ---------------------------------------------------------------------
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select results_eq(
  $$ select team_a_score::int, team_b_score::int from public.match_results where match_id = (select m from ids) $$,
  $$ values (1, 1) $$,
  'visitante vê o placar da partida pública'
);
select is(
  (select count(*)::int from public.match_events where match_id = (select m from ids)),
  0, 'visitante não vê a súmula com nomes'
);
reset role;

update public.profiles set visibility = 'private' where id = 'd0000000-0000-0000-0000-000000000000';
set local role authenticated;
set local request.jwt.claims = '{"sub":"a0000000-0000-0000-0000-000000000000","role":"authenticated"}';
select is(
  (select count(*)::int from public.get_rankings('saves')),
  0, 'perfil privado não aparece no ranking para outros'
);
select throws_ok(
  $$ select * from public.get_player_stats('d0000000-0000-0000-0000-000000000000') $$,
  'P0001', 'FUTLY:profile_private', 'estatísticas de perfil privado não abrem para outros'
);

select * from finish();
rollback;
