-- =====================================================================
-- FUTLY — Migration 0009: súmula, resultado, estatísticas e rankings (Etapa 4)
-- =====================================================================
-- Decisões (ver docs/ROADMAP.md):
--  * Súmula registrada pelo organizador (ou admin), a partir do início da
--    partida. Sem confirmação dos jogadores no MVP.
--  * Correção = anular o evento (soft delete com motivo) e registrar de novo.
--    Tudo auditado. Partida finalizada só muda depois de reaberta.
--  * Resultado entre 2 times, placar informado pelo organizador. Sem exatamente
--    2 times a partida é finalizada "sem resultado" (vale só para eventos).
--  * "Disputou" = check-in, escalado em time ou com evento válido.
--  * player_match_stats é PROJEÇÃO recalculável (spec 12), nunca escrita pelo
--    cliente; recalculada de forma idempotente na finalização.
--  * Rankings: só partidas públicas finalizadas e só perfis visíveis para
--    quem consulta. Aproveitamento exige mínimo de partidas.
-- =====================================================================

create type public.match_event_type as enum (
  'goal', 'assist', 'own_goal', 'nutmeg', 'nutmeg_suffered', 'save'
);

-- ---------------------------------------------------------------------
-- Status: RPCs confiáveis podem finalizar/reabrir (o trigger bloqueia o resto)
-- ---------------------------------------------------------------------
create or replace function public.validate_match()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.starts_at <= now() then
      raise exception 'FUTLY:match_in_past' using errcode = 'P0001';
    end if;
    return new;
  end if;

  -- finalize_match/reopen_match ligam esta flag só dentro da própria transação.
  if coalesce(current_setting('futly.trusted_status_change', true), '') = 'on' then
    return new;
  end if;

  if new.organizer_id <> old.organizer_id then
    raise exception 'FUTLY:match_organizer_immutable' using errcode = 'P0001';
  end if;
  if old.status <> 'scheduled' then
    raise exception 'FUTLY:match_not_editable' using errcode = 'P0001';
  end if;
  if new.status <> old.status and new.status <> 'cancelled' then
    raise exception 'FUTLY:match_invalid_status' using errcode = 'P0001';
  end if;
  if new.starts_at is distinct from old.starts_at and new.starts_at <= now() then
    raise exception 'FUTLY:match_in_past' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- Eventos da súmula
-- ---------------------------------------------------------------------
create table public.match_events (
  id                uuid primary key default gen_random_uuid(),
  match_id          uuid not null references public.matches (id) on delete cascade,
  event_type        public.match_event_type not null,
  player_id         uuid not null references auth.users (id) on delete cascade,
  -- goal: quem deu a assistência; nutmeg: quem levou a caneta.
  related_player_id uuid references auth.users (id) on delete set null,
  team_id           uuid references public.teams (id) on delete set null,
  minute            smallint check (minute is null or minute between 0 and 300),
  status            text not null default 'valid' check (status in ('valid', 'voided')),
  void_reason       text check (void_reason is null or char_length(void_reason) between 3 and 200),
  voided_by         uuid references auth.users (id) on delete set null,
  voided_at         timestamptz,
  created_by        uuid references auth.users (id) on delete set null,
  created_at        timestamptz not null default now(),
  constraint match_events_related_differs check (related_player_id is distinct from player_id),
  constraint match_events_related_kind check (
    related_player_id is null or event_type in ('goal', 'nutmeg')
  )
);

create index match_events_match_idx on public.match_events (match_id, created_at);
create index match_events_player_idx on public.match_events (player_id);
create index match_events_related_idx on public.match_events (related_player_id);
create index match_events_team_idx on public.match_events (team_id);
create index match_events_created_by_idx on public.match_events (created_by);
create index match_events_voided_by_idx on public.match_events (voided_by);

alter table public.match_events enable row level security;

create policy "match_events: quem vê a partida vê a súmula"
  on public.match_events for select
  to authenticated
  using (private.can_view_match(match_id));

revoke insert, update, delete, truncate on public.match_events from anon, authenticated;

-- ---------------------------------------------------------------------
-- Resultado
-- ---------------------------------------------------------------------
create table public.match_results (
  match_id       uuid primary key references public.matches (id) on delete cascade,
  team_a_id      uuid references public.teams (id) on delete set null,
  team_b_id      uuid references public.teams (id) on delete set null,
  -- Nomes guardados para exibir o placar mesmo a visitantes (teams exige login).
  team_a_name    text,
  team_b_name    text,
  team_a_score   smallint check (team_a_score is null or team_a_score between 0 and 99),
  team_b_score   smallint check (team_b_score is null or team_b_score between 0 and 99),
  winner_team_id uuid references public.teams (id) on delete set null,
  has_result     boolean not null,
  finalized_by   uuid references auth.users (id) on delete set null,
  finalized_at   timestamptz not null default now(),
  reopen_count   smallint not null default 0,
  constraint match_results_scores_together check (
    (has_result and team_a_score is not null and team_b_score is not null)
    or (not has_result and team_a_score is null and team_b_score is null)
  )
);

create index match_results_team_a_idx on public.match_results (team_a_id);
create index match_results_team_b_idx on public.match_results (team_b_id);
create index match_results_winner_idx on public.match_results (winner_team_id);
create index match_results_finalized_by_idx on public.match_results (finalized_by);

alter table public.match_results enable row level security;

create policy "match_results: placar visível para quem vê a partida"
  on public.match_results for select
  to anon, authenticated
  using (private.can_view_match(match_id));

revoke insert, update, delete, truncate on public.match_results from anon, authenticated;

-- ---------------------------------------------------------------------
-- Projeção de estatísticas por jogador e partida
-- ---------------------------------------------------------------------
create table public.player_match_stats (
  match_id         uuid not null references public.matches (id) on delete cascade,
  user_id          uuid not null references auth.users (id) on delete cascade,
  team_id          uuid references public.teams (id) on delete set null,
  outcome          text check (outcome is null or outcome in ('win', 'draw', 'loss')),
  points           smallint not null default 0,
  goals            smallint not null default 0,
  assists          smallint not null default 0,
  own_goals        smallint not null default 0,
  nutmegs          smallint not null default 0,
  nutmegs_suffered smallint not null default 0,
  saves            smallint not null default 0,
  primary key (match_id, user_id)
);

create index player_match_stats_user_idx on public.player_match_stats (user_id);
create index player_match_stats_team_idx on public.player_match_stats (team_id);

alter table public.player_match_stats enable row level security;

create policy "player_match_stats: quem vê a partida vê o resumo"
  on public.player_match_stats for select
  to authenticated
  using (private.can_view_match(match_id));

revoke insert, update, delete, truncate on public.player_match_stats from anon, authenticated;

-- Recalcula a projeção de uma partida (idempotente: apaga e refaz).
create or replace function private.recalculate_match_stats(_match_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  _result public.match_results%rowtype;
begin
  delete from public.player_match_stats s where s.match_id = _match_id;

  if not exists (
    select 1 from public.matches m where m.id = _match_id and m.status = 'finished'
  ) then
    return;
  end if;

  select * into _result from public.match_results r where r.match_id = _match_id;

  with valid_events as (
    select e.* from public.match_events e
    where e.match_id = _match_id and e.status = 'valid'
  ),
  players as (
    select p.user_id from public.match_participants p
    where p.match_id = _match_id and p.status = 'checked_in'
    union
    select tm.user_id from public.team_members tm where tm.match_id = _match_id
    union
    select e.player_id from valid_events e
  ),
  per_player as (
    select
      pl.user_id,
      tm.team_id,
      (select count(*) from valid_events e where e.player_id = pl.user_id and e.event_type = 'goal') as goals,
      (select count(*) from valid_events e
        where (e.player_id = pl.user_id and e.event_type = 'assist')
           or (e.related_player_id = pl.user_id and e.event_type = 'goal')) as assists,
      (select count(*) from valid_events e where e.player_id = pl.user_id and e.event_type = 'own_goal') as own_goals,
      (select count(*) from valid_events e where e.player_id = pl.user_id and e.event_type = 'nutmeg') as nutmegs,
      (select count(*) from valid_events e
        where (e.player_id = pl.user_id and e.event_type = 'nutmeg_suffered')
           or (e.related_player_id = pl.user_id and e.event_type = 'nutmeg')) as nutmegs_suffered,
      (select count(*) from valid_events e where e.player_id = pl.user_id and e.event_type = 'save') as saves
    from players pl
    left join public.team_members tm on tm.match_id = _match_id and tm.user_id = pl.user_id
  )
  insert into public.player_match_stats
    (match_id, user_id, team_id, outcome, points, goals, assists, own_goals, nutmegs, nutmegs_suffered, saves)
  select
    _match_id, pp.user_id, pp.team_id,
    o.outcome,
    case o.outcome when 'win' then 3 when 'draw' then 1 else 0 end,
    pp.goals, pp.assists, pp.own_goals, pp.nutmegs, pp.nutmegs_suffered, pp.saves
  from per_player pp
  cross join lateral (
    select case
      when not coalesce(_result.has_result, false) then null
      when pp.team_id is null or pp.team_id not in (_result.team_a_id, _result.team_b_id) then null
      when _result.winner_team_id is null then 'draw'
      when _result.winner_team_id = pp.team_id then 'win'
      else 'loss'
    end as outcome
  ) o;
end;
$$;

revoke execute on function private.recalculate_match_stats(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- RPCs da súmula (organizador ou admin)
-- ---------------------------------------------------------------------
create or replace function private.lock_match_for_scoresheet(_match_id uuid, _allow_finished boolean)
returns public.matches
language plpgsql
security definer
set search_path = ''
as $$
declare
  _uid uuid := private.require_uid();
  _match public.matches%rowtype;
begin
  select * into _match from public.matches m where m.id = _match_id for update;
  if not found then
    raise exception 'FUTLY:match_not_found' using errcode = 'P0001';
  end if;
  if _match.organizer_id <> _uid and not private.is_admin() then
    raise exception 'FUTLY:not_organizer' using errcode = 'P0001';
  end if;
  if _match.status = 'cancelled' then
    raise exception 'FUTLY:match_not_open' using errcode = 'P0001';
  end if;
  if _match.status = 'finished' and not _allow_finished then
    raise exception 'FUTLY:match_finished' using errcode = 'P0001';
  end if;
  if now() < _match.starts_at then
    raise exception 'FUTLY:match_not_started' using errcode = 'P0001';
  end if;
  return _match;
end;
$$;

revoke execute on function private.lock_match_for_scoresheet(uuid, boolean) from public, anon, authenticated;

create or replace function public.record_match_event(
  _match_id uuid,
  _event_type public.match_event_type,
  _player_id uuid,
  _related_player_id uuid default null,
  _minute integer default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  _uid uuid := private.require_uid();
  _event_id uuid;
  _team uuid;
begin
  perform private.lock_match_for_scoresheet(_match_id, false);

  if not exists (
    select 1 from public.match_participants p
    where p.match_id = _match_id and p.user_id = _player_id
      and p.status in ('confirmed', 'checked_in')
  ) then
    raise exception 'FUTLY:not_eligible' using errcode = 'P0001';
  end if;
  if _related_player_id is not null and not exists (
    select 1 from public.match_participants p
    where p.match_id = _match_id and p.user_id = _related_player_id
      and p.status in ('confirmed', 'checked_in')
  ) then
    raise exception 'FUTLY:not_eligible' using errcode = 'P0001';
  end if;

  select tm.team_id into _team
  from public.team_members tm where tm.match_id = _match_id and tm.user_id = _player_id;

  insert into public.match_events
    (match_id, event_type, player_id, related_player_id, team_id, minute, created_by)
  values (_match_id, _event_type, _player_id, _related_player_id, _team, _minute, _uid)
  returning id into _event_id;

  insert into public.audit_logs (actor_id, entity_type, entity_id, action, new_values)
  values (_uid, 'match', _match_id, 'event_recorded',
          jsonb_build_object('event_id', _event_id, 'type', _event_type, 'player_id', _player_id,
                             'related_player_id', _related_player_id, 'minute', _minute));
  return _event_id;
end;
$$;

create or replace function public.void_match_event(_event_id uuid, _reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  _uid uuid := private.require_uid();
  _match_id uuid;
begin
  select e.match_id into _match_id
  from public.match_events e where e.id = _event_id and e.status = 'valid';
  if _match_id is null then
    raise exception 'FUTLY:event_not_found' using errcode = 'P0001';
  end if;
  if _reason is null or char_length(trim(_reason)) < 3 then
    raise exception 'FUTLY:reason_required' using errcode = 'P0001';
  end if;

  perform private.lock_match_for_scoresheet(_match_id, false);

  update public.match_events e
     set status = 'voided', void_reason = trim(_reason), voided_by = _uid, voided_at = now()
   where e.id = _event_id;

  insert into public.audit_logs (actor_id, entity_type, entity_id, action, new_values)
  values (_uid, 'match', _match_id, 'event_voided',
          jsonb_build_object('event_id', _event_id, 'reason', trim(_reason)));
end;
$$;

-- Finaliza: grava o resultado, encerra a partida, recalcula e avisa os jogadores.
create or replace function public.finalize_match(
  _match_id uuid,
  _team_a_score integer default null,
  _team_b_score integer default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  _uid uuid := private.require_uid();
  _match public.matches%rowtype;
  _team_a public.teams%rowtype;
  _team_b public.teams%rowtype;
  _team_count int;
  _has_result boolean;
  _winner uuid;
  _reopens smallint;
begin
  _match := private.lock_match_for_scoresheet(_match_id, false);

  select count(*) into _team_count from public.teams t where t.match_id = _match_id;
  _has_result := _team_count = 2;

  if _has_result then
    if _team_a_score is null or _team_b_score is null then
      raise exception 'FUTLY:score_required' using errcode = 'P0001';
    end if;
    if _team_a_score not between 0 and 99 or _team_b_score not between 0 and 99 then
      raise exception 'FUTLY:invalid_score' using errcode = 'P0001';
    end if;
    select * into _team_a from public.teams t where t.match_id = _match_id and t.position = 1;
    select * into _team_b from public.teams t where t.match_id = _match_id and t.position = 2;
    _winner := case
      when _team_a_score > _team_b_score then _team_a.id
      when _team_b_score > _team_a_score then _team_b.id
    end;
  elsif _team_a_score is not null or _team_b_score is not null then
    raise exception 'FUTLY:result_needs_two_teams' using errcode = 'P0001';
  end if;

  select r.reopen_count into _reopens from public.match_results r where r.match_id = _match_id;

  insert into public.match_results as r
    (match_id, team_a_id, team_b_id, team_a_name, team_b_name, team_a_score, team_b_score,
     winner_team_id, has_result, finalized_by, finalized_at, reopen_count)
  values (
    _match_id,
    case when _has_result then _team_a.id end, case when _has_result then _team_b.id end,
    case when _has_result then _team_a.name end, case when _has_result then _team_b.name end,
    case when _has_result then _team_a_score end, case when _has_result then _team_b_score end,
    _winner, _has_result, _uid, now(), coalesce(_reopens, 0)
  )
  on conflict (match_id) do update set
    team_a_id = excluded.team_a_id, team_b_id = excluded.team_b_id,
    team_a_name = excluded.team_a_name, team_b_name = excluded.team_b_name,
    team_a_score = excluded.team_a_score, team_b_score = excluded.team_b_score,
    winner_team_id = excluded.winner_team_id, has_result = excluded.has_result,
    finalized_by = excluded.finalized_by, finalized_at = excluded.finalized_at;

  perform set_config('futly.trusted_status_change', 'on', true);
  update public.matches m set status = 'finished' where m.id = _match_id;
  perform set_config('futly.trusted_status_change', 'off', true);

  perform private.recalculate_match_stats(_match_id);

  insert into public.audit_logs (actor_id, entity_type, entity_id, action, new_values)
  values (_uid, 'match', _match_id, 'finalized',
          jsonb_build_object('team_a_score', _team_a_score, 'team_b_score', _team_b_score,
                             'has_result', _has_result));

  perform private.notify_match_participants(
    _match_id, 'result_published',
    'Resultado publicado',
    case when _has_result
      then format('"%s": %s %s x %s %s. Veja a súmula e suas estatísticas.',
                  _match.title, _team_a.name, _team_a_score, _team_b_score, _team_b.name)
      else format('"%s" foi encerrada. Veja a súmula e suas estatísticas.', _match.title)
    end
  );
end;
$$;

-- Reabre para correção: volta a "agendada", apaga a projeção e registra o motivo.
create or replace function public.reopen_match(_match_id uuid, _reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  _uid uuid := private.require_uid();
  _match public.matches%rowtype;
begin
  _match := private.lock_match_for_scoresheet(_match_id, true);
  if _match.status <> 'finished' then
    raise exception 'FUTLY:match_not_finished' using errcode = 'P0001';
  end if;
  if _reason is null or char_length(trim(_reason)) < 3 then
    raise exception 'FUTLY:reason_required' using errcode = 'P0001';
  end if;

  perform set_config('futly.trusted_status_change', 'on', true);
  update public.matches m set status = 'scheduled' where m.id = _match_id;
  perform set_config('futly.trusted_status_change', 'off', true);

  update public.match_results r set reopen_count = r.reopen_count + 1 where r.match_id = _match_id;
  perform private.recalculate_match_stats(_match_id);

  insert into public.audit_logs (actor_id, entity_type, entity_id, action, new_values)
  values (_uid, 'match', _match_id, 'reopened', jsonb_build_object('reason', trim(_reason)));
end;
$$;

-- Notificação nova: resultado publicado.
alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type in (
  'promoted_from_waitlist', 'match_updated', 'match_cancelled', 'teams_ready', 'result_published'
));

-- ---------------------------------------------------------------------
-- Leituras: súmula, estatísticas, histórico e rankings
-- ---------------------------------------------------------------------
create view public.match_event_listings
with (security_invoker = true)
as
select
  e.id,
  e.match_id,
  e.event_type,
  e.player_id,
  private.profile_display_name(e.player_id) as player_name,
  e.related_player_id,
  private.profile_display_name(e.related_player_id) as related_player_name,
  e.team_id,
  e.minute,
  e.status,
  e.void_reason,
  e.created_at
from public.match_events e;

grant select on public.match_event_listings to authenticated;

-- Perfil visível para quem consulta (mesma regra da policy de profiles).
create or replace function private.can_view_profile(_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = _user_id
      and (
        p.visibility = 'public'
        or (p.visibility = 'authenticated' and (select auth.uid()) is not null)
        or p.id = (select auth.uid())
        or private.is_admin()
      )
  );
$$;

revoke execute on function private.can_view_profile(uuid) from public, anon, authenticated;

-- Totais do jogador nas partidas finalizadas que quem consulta pode ver.
create or replace function public.get_player_stats(_user_id uuid)
returns table (
  matches_played integer,
  matches_with_result integer,
  wins integer,
  draws integer,
  losses integer,
  points integer,
  goals integer,
  assists integer,
  own_goals integer,
  nutmegs integer,
  nutmegs_suffered integer,
  saves integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.can_view_profile(_user_id) then
    raise exception 'FUTLY:profile_private' using errcode = 'P0001';
  end if;
  return query
  select
    count(*)::int,
    count(s.outcome)::int,
    count(*) filter (where s.outcome = 'win')::int,
    count(*) filter (where s.outcome = 'draw')::int,
    count(*) filter (where s.outcome = 'loss')::int,
    coalesce(sum(s.points), 0)::int,
    coalesce(sum(s.goals), 0)::int,
    coalesce(sum(s.assists), 0)::int,
    coalesce(sum(s.own_goals), 0)::int,
    coalesce(sum(s.nutmegs), 0)::int,
    coalesce(sum(s.nutmegs_suffered), 0)::int,
    coalesce(sum(s.saves), 0)::int
  from public.player_match_stats s
  join public.matches m on m.id = s.match_id
  where s.user_id = _user_id
    and m.status = 'finished'
    and private.can_view_match(m.id);
end;
$$;

create or replace function public.get_player_history(_user_id uuid, _limit integer default 20)
returns table (
  match_id uuid,
  title text,
  starts_at timestamptz,
  modality public.match_modality,
  city_name text,
  team_name text,
  outcome text,
  team_a_name text,
  team_b_name text,
  team_a_score smallint,
  team_b_score smallint,
  goals smallint,
  assists smallint,
  saves smallint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.can_view_profile(_user_id) then
    raise exception 'FUTLY:profile_private' using errcode = 'P0001';
  end if;
  return query
  select m.id, m.title, m.starts_at, m.modality, c.name, t.name, s.outcome,
         r.team_a_name, r.team_b_name, r.team_a_score, r.team_b_score,
         s.goals, s.assists, s.saves
  from public.player_match_stats s
  join public.matches m on m.id = s.match_id
  join public.venues v on v.id = m.venue_id
  join public.cities c on c.id = v.city_id
  left join public.teams t on t.id = s.team_id
  left join public.match_results r on r.match_id = m.id
  where s.user_id = _user_id
    and m.status = 'finished'
    and private.can_view_match(m.id)
  order by m.starts_at desc
  limit least(greatest(coalesce(_limit, 20), 1), 100);
end;
$$;

-- Rankings por volume (goals, assists, wins, nutmegs, saves) ou eficiência
-- (win_rate, com mínimo de partidas com resultado).
create or replace function public.get_rankings(
  _metric text,
  _city_id uuid default null,
  _modality public.match_modality default null,
  _from timestamptz default null,
  _to timestamptz default null,
  _min_matches integer default 3,
  _limit integer default 50
)
returns table (
  user_id uuid,
  display_name text,
  matches_played integer,
  value numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if _metric not in ('goals', 'assists', 'wins', 'win_rate', 'nutmegs', 'saves') then
    raise exception 'FUTLY:invalid_metric' using errcode = 'P0001';
  end if;

  return query
  with totals as (
    select
      s.user_id,
      count(*)::int as played,
      count(s.outcome)::int as with_result,
      sum(s.goals) as goals,
      sum(s.assists) as assists,
      count(*) filter (where s.outcome = 'win') as wins,
      sum(s.points) as points,
      sum(s.nutmegs) as nutmegs,
      sum(s.saves) as saves
    from public.player_match_stats s
    join public.matches m on m.id = s.match_id
    join public.venues v on v.id = m.venue_id
    where m.status = 'finished'
      and m.visibility = 'public'
      and (_city_id is null or v.city_id = _city_id)
      and (_modality is null or m.modality = _modality)
      and (_from is null or m.starts_at >= _from)
      and (_to is null or m.starts_at <= _to)
    group by s.user_id
  ),
  ranked as (
    select
      t.user_id,
      t.played,
      case _metric
        when 'goals' then t.goals::numeric
        when 'assists' then t.assists::numeric
        when 'wins' then t.wins::numeric
        when 'nutmegs' then t.nutmegs::numeric
        when 'saves' then t.saves::numeric
        when 'win_rate' then
          case when t.with_result >= greatest(coalesce(_min_matches, 3), 1)
            then round(t.points::numeric / (t.with_result * 3), 4)
          end
      end as metric_value
    from totals t
  )
  select r.user_id, private.profile_display_name(r.user_id), r.played, r.metric_value
  from ranked r
  where r.metric_value is not null
    and r.metric_value > 0
    and private.can_view_profile(r.user_id)
  order by r.metric_value desc, r.played desc, r.user_id
  limit least(greatest(coalesce(_limit, 50), 1), 100);
end;
$$;

do $$
declare
  _fn text;
begin
  foreach _fn in array array[
    'public.record_match_event(uuid, public.match_event_type, uuid, uuid, integer)',
    'public.void_match_event(uuid, text)',
    'public.finalize_match(uuid, integer, integer)',
    'public.reopen_match(uuid, text)'
  ] loop
    execute format('revoke execute on function %s from public, anon', _fn);
    execute format('grant execute on function %s to authenticated', _fn);
  end loop;

  -- Leituras: visitantes veem estatísticas de perfis públicos e o ranking.
  foreach _fn in array array[
    'public.get_player_stats(uuid)',
    'public.get_player_history(uuid, integer)',
    'public.get_rankings(text, uuid, public.match_modality, timestamptz, timestamptz, integer, integer)'
  ] loop
    execute format('revoke execute on function %s from public', _fn);
    execute format('grant execute on function %s to anon, authenticated', _fn);
  end loop;
end $$;

-- Súmula ao vivo na tela da partida.
alter publication supabase_realtime add table public.match_events;
