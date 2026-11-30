-- =====================================================================
-- FUTLY — Migration 0006: inscrições, lista de espera, check-in e times (Etapa 3)
-- =====================================================================
-- Decisões (propostas do roadmap, ver docs/ROADMAP.md):
--  * Inscrição e desistência até o horário de início da partida.
--  * Desistência sem penalidade no MVP; o horário fica registrado (cancelled_at).
--  * Check-in só pelo organizador (ou admin). Abandono/ausência = `no_show`.
--  * Toda escrita em inscrições e times passa por RPCs SECURITY DEFINER que
--    travam a linha da partida (SELECT ... FOR UPDATE): sem corrida pela última
--    vaga e sem inscrição duplicada (UNIQUE match_id, user_id).
--  * Vaga ocupada = `confirmed` ou `checked_in`. Ao liberar vaga (desistência ou
--    aumento de capacidade) o primeiro da lista de espera é promovido.
--  * Lista de participantes: visível para usuários logados que podem ver a
--    partida. Visitante vê só a contagem de vagas.
-- =====================================================================

create type public.registration_status as enum (
  'confirmed', 'waitlisted', 'cancelled', 'checked_in', 'no_show'
);

-- ---------------------------------------------------------------------
-- Inscrições
-- ---------------------------------------------------------------------
create table public.match_participants (
  id            uuid primary key default gen_random_uuid(),
  match_id      uuid not null references public.matches (id) on delete cascade,
  user_id       uuid not null references auth.users (id) on delete cascade,
  status        public.registration_status not null,
  registered_at timestamptz not null default now(),
  confirmed_at  timestamptz,
  waitlisted_at timestamptz,
  cancelled_at  timestamptz,
  check_in_at   timestamptz,
  checked_in_by uuid references auth.users (id) on delete set null,
  updated_at    timestamptz not null default now(),
  constraint match_participants_unique unique (match_id, user_id)
);

create index match_participants_match_status_idx
  on public.match_participants (match_id, status, waitlisted_at);
create index match_participants_user_idx on public.match_participants (user_id);
create index match_participants_checked_in_by_idx on public.match_participants (checked_in_by);

create trigger match_participants_set_updated_at
  before update on public.match_participants
  for each row execute function public.set_updated_at();

alter table public.match_participants enable row level security;
revoke insert, update, delete, truncate on public.match_participants from anon, authenticated;

-- ---------------------------------------------------------------------
-- Helpers (schema private, fora da API)
-- ---------------------------------------------------------------------
create or replace function private.is_match_participant(_match_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.match_participants p
    where p.match_id = _match_id
      and p.user_id = (select auth.uid())
      and p.status <> 'cancelled'
  );
$$;

-- Quem pode ver a partida: pública, organizador, participante ou admin.
create or replace function private.can_view_match(_match_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.matches m
    where m.id = _match_id
      and (
        m.visibility = 'public'
        or m.organizer_id = (select auth.uid())
        or private.is_admin()
        or private.is_match_participant(m.id)
      )
  );
$$;

create or replace function private.match_occupied_count(_match_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::int from public.match_participants p
  where p.match_id = _match_id and p.status in ('confirmed', 'checked_in');
$$;

create or replace function private.match_waitlist_count(_match_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::int from public.match_participants p
  where p.match_id = _match_id and p.status = 'waitlisted';
$$;

create or replace function private.my_registration_status(_match_id uuid)
returns public.registration_status
language sql
stable
security definer
set search_path = ''
as $$
  select p.status from public.match_participants p
  where p.match_id = _match_id and p.user_id = (select auth.uid());
$$;

create or replace function private.waitlist_position(_match_id uuid, _user_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select q.position::int from (
    select p.user_id,
           row_number() over (order by p.waitlisted_at, p.id) as position
    from public.match_participants p
    where p.match_id = _match_id and p.status = 'waitlisted'
  ) q
  where q.user_id = _user_id;
$$;

-- Promove a lista de espera enquanto houver vaga. Chamada com a partida travada.
create or replace function private.promote_waitlist(_match_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  _capacity int;
  _free int;
  _promoted int := 0;
begin
  select m.capacity into _capacity from public.matches m where m.id = _match_id;
  _free := _capacity - private.match_occupied_count(_match_id);
  if _free <= 0 then
    return 0;
  end if;

  with next_in_line as (
    select p.id from public.match_participants p
    where p.match_id = _match_id and p.status = 'waitlisted'
    order by p.waitlisted_at, p.id
    limit _free
    for update
  )
  update public.match_participants p
     set status = 'confirmed', confirmed_at = now()
    from next_in_line n
   where p.id = n.id;
  get diagnostics _promoted = row_count;
  return _promoted;
end;
$$;

do $$
declare
  _fn text;
begin
  foreach _fn in array array[
    'private.is_match_participant(uuid)',
    'private.can_view_match(uuid)',
    'private.match_occupied_count(uuid)',
    'private.match_waitlist_count(uuid)',
    'private.my_registration_status(uuid)',
    'private.waitlist_position(uuid, uuid)'
  ] loop
    execute format('revoke execute on function %s from public', _fn);
    execute format('grant execute on function %s to anon, authenticated, service_role', _fn);
  end loop;
end $$;

revoke execute on function private.promote_waitlist(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Partidas: participantes também veem partidas privadas em que estão inscritos
-- ---------------------------------------------------------------------
drop policy "matches: leitura de públicas, próprias ou admin" on public.matches;
create policy "matches: leitura de públicas, próprias, inscritas ou admin"
  on public.matches for select
  to anon, authenticated
  using (
    visibility = 'public'
    or organizer_id = (select auth.uid())
    or (select private.is_admin())
    or private.is_match_participant(id)
  );

create policy "match_participants: quem vê a partida vê a lista"
  on public.match_participants for select
  to authenticated
  using (private.can_view_match(match_id));

-- Capacidade: não reduzir abaixo dos confirmados; aumentar promove a lista de espera.
create or replace function public.validate_match_capacity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.capacity < old.capacity and new.capacity < private.match_occupied_count(new.id) then
    raise exception 'FUTLY:capacity_below_confirmed' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create or replace function public.promote_on_capacity_increase()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.capacity > old.capacity and new.status = 'scheduled' then
    perform private.promote_waitlist(new.id);
  end if;
  return new;
end;
$$;

revoke execute on function public.validate_match_capacity() from public, anon, authenticated;
revoke execute on function public.promote_on_capacity_increase() from public, anon, authenticated;

create trigger matches_validate_capacity
  before update of capacity on public.matches
  for each row execute function public.validate_match_capacity();

create trigger matches_promote_on_capacity
  after update of capacity on public.matches
  for each row execute function public.promote_on_capacity_increase();

-- ---------------------------------------------------------------------
-- Times
-- ---------------------------------------------------------------------
create table public.teams (
  id         uuid primary key default gen_random_uuid(),
  match_id   uuid not null references public.matches (id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 40),
  color      text not null check (color ~ '^#[0-9A-Fa-f]{6}$'),
  position   smallint not null check (position between 1 and 8),
  created_at timestamptz not null default now(),
  constraint teams_match_position_unique unique (match_id, position),
  constraint teams_id_match_unique unique (id, match_id)
);

create table public.team_members (
  id         uuid primary key default gen_random_uuid(),
  team_id    uuid not null,
  match_id   uuid not null,
  user_id    uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  -- O time precisa ser da mesma partida; um jogador em um só time por partida.
  constraint team_members_team_fk foreign key (team_id, match_id)
    references public.teams (id, match_id) on delete cascade,
  constraint team_members_match_user_unique unique (match_id, user_id)
);

create index team_members_team_idx on public.team_members (team_id);
create index team_members_user_idx on public.team_members (user_id);

alter table public.teams enable row level security;
alter table public.team_members enable row level security;

create policy "teams: quem vê a partida vê os times"
  on public.teams for select
  to authenticated
  using (private.can_view_match(match_id));

create policy "team_members: quem vê a partida vê a escalação"
  on public.team_members for select
  to authenticated
  using (private.can_view_match(match_id));

revoke insert, update, delete, truncate on public.teams from anon, authenticated;
revoke insert, update, delete, truncate on public.team_members from anon, authenticated;

-- ---------------------------------------------------------------------
-- RPCs de inscrição
-- ---------------------------------------------------------------------
create or replace function private.require_uid()
returns uuid
language plpgsql
stable
set search_path = ''
as $$
declare
  _uid uuid := (select auth.uid());
begin
  if _uid is null then
    raise exception 'FUTLY:auth_required' using errcode = 'P0001';
  end if;
  return _uid;
end;
$$;

revoke execute on function private.require_uid() from public, anon;
grant execute on function private.require_uid() to authenticated, service_role;

-- Entrar na partida: confirma se houver vaga, senão entra na lista de espera.
-- Idempotente: quem já está inscrito recebe o estado atual.
create or replace function public.join_match(_match_id uuid, _invite_token text default null)
returns table (result_status public.registration_status, waitlist_position integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  _uid uuid := private.require_uid();
  _match public.matches%rowtype;
  _current public.registration_status;
  _new_status public.registration_status;
begin
  select * into _match from public.matches m where m.id = _match_id for update;
  if not found then
    raise exception 'FUTLY:match_not_found' using errcode = 'P0001';
  end if;

  select p.status into _current
  from public.match_participants p
  where p.match_id = _match_id and p.user_id = _uid;

  if _match.visibility = 'private'
     and _match.organizer_id <> _uid
     and not private.is_admin()
     and coalesce(_current, 'cancelled') = 'cancelled'
     and not exists (
       select 1 from public.match_invites i
       where i.match_id = _match_id and i.token = _invite_token
     ) then
    raise exception 'FUTLY:invite_required' using errcode = 'P0001';
  end if;

  if _match.status <> 'scheduled' then
    raise exception 'FUTLY:match_not_open' using errcode = 'P0001';
  end if;
  if now() >= _match.starts_at then
    raise exception 'FUTLY:registration_closed' using errcode = 'P0001';
  end if;

  if _current in ('confirmed', 'waitlisted', 'checked_in') then
    return query select _current, private.waitlist_position(_match_id, _uid);
    return;
  end if;

  _new_status := case
    when private.match_occupied_count(_match_id) < _match.capacity then 'confirmed'
    else 'waitlisted'
  end;

  insert into public.match_participants as p
    (match_id, user_id, status, confirmed_at, waitlisted_at)
  values (
    _match_id, _uid, _new_status,
    case when _new_status = 'confirmed' then now() end,
    case when _new_status = 'waitlisted' then now() end
  )
  on conflict on constraint match_participants_unique do update
    set status = excluded.status,
        confirmed_at = excluded.confirmed_at,
        waitlisted_at = excluded.waitlisted_at,
        cancelled_at = null,
        check_in_at = null,
        checked_in_by = null;

  return query select _new_status, private.waitlist_position(_match_id, _uid);
end;
$$;

-- Sair da partida (até o início). Libera a vaga e promove a lista de espera.
create or replace function public.leave_match(_match_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  _uid uuid := private.require_uid();
  _match public.matches%rowtype;
  _current public.registration_status;
begin
  select * into _match from public.matches m where m.id = _match_id for update;
  if not found then
    raise exception 'FUTLY:match_not_found' using errcode = 'P0001';
  end if;

  select p.status into _current
  from public.match_participants p
  where p.match_id = _match_id and p.user_id = _uid
  for update;

  if _current is null or _current = 'cancelled' then
    raise exception 'FUTLY:not_registered' using errcode = 'P0001';
  end if;
  if _match.status = 'scheduled' and now() >= _match.starts_at and _current <> 'waitlisted' then
    raise exception 'FUTLY:leave_closed' using errcode = 'P0001';
  end if;

  update public.match_participants p
     set status = 'cancelled', cancelled_at = now()
   where p.match_id = _match_id and p.user_id = _uid;

  delete from public.team_members tm where tm.match_id = _match_id and tm.user_id = _uid;

  if _current in ('confirmed', 'checked_in') and _match.status = 'scheduled' then
    perform private.promote_waitlist(_match_id);
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- RPCs do organizador
-- ---------------------------------------------------------------------
create or replace function private.lock_match_as_organizer(_match_id uuid)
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
  if _match.status <> 'scheduled' then
    raise exception 'FUTLY:match_not_open' using errcode = 'P0001';
  end if;
  return _match;
end;
$$;

revoke execute on function private.lock_match_as_organizer(uuid) from public, anon, authenticated;

-- Check-in: presente (checked_in), ausente (no_show) ou desfazer (confirmed).
create or replace function public.set_participant_presence(
  _match_id uuid,
  _user_id uuid,
  _presence public.registration_status
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  _uid uuid := private.require_uid();
  _old public.registration_status;
begin
  perform private.lock_match_as_organizer(_match_id);

  if _presence not in ('checked_in', 'no_show', 'confirmed') then
    raise exception 'FUTLY:invalid_presence' using errcode = 'P0001';
  end if;

  select p.status into _old
  from public.match_participants p
  where p.match_id = _match_id and p.user_id = _user_id
  for update;

  if _old is null or _old not in ('confirmed', 'checked_in', 'no_show') then
    raise exception 'FUTLY:not_eligible' using errcode = 'P0001';
  end if;

  update public.match_participants p
     set status = _presence,
         check_in_at = case when _presence = 'checked_in' then now() end,
         checked_in_by = case when _presence = 'confirmed' then null else _uid end
   where p.match_id = _match_id and p.user_id = _user_id;

  if _presence = 'no_show' then
    delete from public.team_members tm where tm.match_id = _match_id and tm.user_id = _user_id;
  end if;

  if _old is distinct from _presence then
    insert into public.audit_logs (actor_id, entity_type, entity_id, action, old_values, new_values)
    values (
      _uid, 'match', _match_id, 'presence',
      jsonb_build_object('user_id', _user_id, 'status', _old),
      jsonb_build_object('user_id', _user_id, 'status', _presence)
    );
  end if;
end;
$$;

-- Monta os times no servidor. Elegíveis: quem fez check-in; se ninguém fez,
-- os confirmados. Sorteio = embaralha e distribui alternando; ordem de chegada
-- = preenche os times em sequência; manual = cria os times vazios.
create or replace function public.generate_teams(
  _match_id uuid,
  _team_count integer default 2,
  _method public.team_formation_method default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  _uid uuid := private.require_uid();
  _match public.matches%rowtype;
  _method_used public.team_formation_method;
  _eligible int;
  _team_size int;
  _only_checked_in boolean;
  _colors text[] := array['#20C875', '#F59E0B', '#38BDF8', '#F472B6', '#A78BFA', '#F87171', '#FACC15', '#94A3B8'];
begin
  _match := private.lock_match_as_organizer(_match_id);
  if _team_count is null or _team_count < 2 or _team_count > 8 then
    raise exception 'FUTLY:invalid_team_count' using errcode = 'P0001';
  end if;
  _method_used := coalesce(_method, _match.team_formation_method);

  _only_checked_in := exists (
    select 1 from public.match_participants p
    where p.match_id = _match_id and p.status = 'checked_in'
  );

  select count(*) into _eligible
  from public.match_participants p
  where p.match_id = _match_id
    and (p.status = 'checked_in' or (not _only_checked_in and p.status = 'confirmed'));

  if _method_used <> 'manual' and _eligible < _team_count then
    raise exception 'FUTLY:not_enough_players' using errcode = 'P0001';
  end if;

  delete from public.teams t where t.match_id = _match_id;

  insert into public.teams (match_id, name, color, position)
  select _match_id, 'Time ' || chr(64 + i), _colors[i], i
  from generate_series(1, _team_count) as i;

  if _method_used <> 'manual' then
    _team_size := ceil(_eligible::numeric / _team_count)::int;

    with players as (
      select p.user_id,
             row_number() over (
               order by
                 case when _method_used = 'draw' then random() end,
                 coalesce(p.check_in_at, p.confirmed_at, p.registered_at),
                 p.id
             ) as rn
      from public.match_participants p
      where p.match_id = _match_id
        and (p.status = 'checked_in' or (not _only_checked_in and p.status = 'confirmed'))
    )
    insert into public.team_members (team_id, match_id, user_id)
    select t.id, _match_id, pl.user_id
    from players pl
    join public.teams t
      on t.match_id = _match_id
     and t.position = case
           when _method_used = 'draw' then ((pl.rn - 1) % _team_count) + 1
           else least(_team_count, ((pl.rn - 1) / _team_size) + 1)
         end;
  end if;

  insert into public.audit_logs (actor_id, entity_type, entity_id, action, new_values)
  values (
    _uid, 'match', _match_id, 'teams_generated',
    jsonb_build_object('method', _method_used, 'team_count', _team_count,
                       'eligible', _eligible, 'only_checked_in', _only_checked_in)
  );
end;
$$;

-- Ajuste manual: move o jogador para um time (ou tira de todos com _team_id nulo).
create or replace function public.assign_team_member(
  _match_id uuid,
  _user_id uuid,
  _team_id uuid default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  _uid uuid := private.require_uid();
  _old_team uuid;
begin
  perform private.lock_match_as_organizer(_match_id);

  if not exists (
    select 1 from public.match_participants p
    where p.match_id = _match_id and p.user_id = _user_id
      and p.status in ('confirmed', 'checked_in')
  ) then
    raise exception 'FUTLY:not_eligible' using errcode = 'P0001';
  end if;
  if _team_id is not null and not exists (
    select 1 from public.teams t where t.id = _team_id and t.match_id = _match_id
  ) then
    raise exception 'FUTLY:team_not_found' using errcode = 'P0001';
  end if;

  select tm.team_id into _old_team
  from public.team_members tm where tm.match_id = _match_id and tm.user_id = _user_id;

  delete from public.team_members tm where tm.match_id = _match_id and tm.user_id = _user_id;
  if _team_id is not null then
    insert into public.team_members (team_id, match_id, user_id) values (_team_id, _match_id, _user_id);
  end if;

  if _old_team is distinct from _team_id then
    insert into public.audit_logs (actor_id, entity_type, entity_id, action, old_values, new_values)
    values (
      _uid, 'match', _match_id, 'team_member_moved',
      jsonb_build_object('user_id', _user_id, 'team_id', _old_team),
      jsonb_build_object('user_id', _user_id, 'team_id', _team_id)
    );
  end if;
end;
$$;

do $$
declare
  _fn text;
begin
  foreach _fn in array array[
    'public.join_match(uuid, text)',
    'public.leave_match(uuid)',
    'public.set_participant_presence(uuid, uuid, public.registration_status)',
    'public.generate_teams(uuid, integer, public.team_formation_method)',
    'public.assign_team_member(uuid, uuid, uuid)'
  ] loop
    execute format('revoke execute on function %s from public, anon', _fn);
    execute format('grant execute on function %s to authenticated', _fn);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- Listagens
-- ---------------------------------------------------------------------
-- Participantes com nome público e time. security_invoker: RLS de quem consulta.
create view public.match_participant_listings
with (security_invoker = true)
as
select
  p.match_id,
  p.user_id,
  private.profile_display_name(p.user_id) as display_name,
  p.status,
  p.registered_at,
  p.confirmed_at,
  p.waitlisted_at,
  p.check_in_at,
  case when p.status = 'waitlisted' then
    row_number() over (
      partition by p.match_id, (p.status = 'waitlisted')
      order by p.waitlisted_at, p.id
    )::int
  end as waitlist_position,
  tm.team_id
from public.match_participants p
left join public.team_members tm on tm.match_id = p.match_id and tm.user_id = p.user_id
where p.status <> 'cancelled';

grant select on public.match_participant_listings to authenticated;

-- match_listings ganha contagem de vagas e o status do usuário (colunas no fim).
create or replace view public.match_listings
with (security_invoker = true)
as
select
  m.id,
  m.organizer_id,
  private.profile_display_name(m.organizer_id) as organizer_name,
  m.title,
  m.description,
  m.modality,
  m.starts_at,
  m.ends_at,
  m.capacity,
  m.skill_level,
  m.price_cents,
  m.currency,
  m.visibility,
  m.status,
  m.team_formation_method,
  m.rules,
  m.created_at,
  m.updated_at,
  m.venue_id,
  v.name as venue_name,
  v.address as venue_address,
  v.neighborhood as venue_neighborhood,
  v.latitude as venue_latitude,
  v.longitude as venue_longitude,
  v.venue_type,
  v.city_id,
  c.name as city_name,
  c.state_code,
  private.match_occupied_count(m.id) as confirmed_count,
  private.match_waitlist_count(m.id) as waitlist_count,
  private.my_registration_status(m.id) as my_status
from public.matches m
join public.venues v on v.id = m.venue_id
join public.cities c on c.id = v.city_id;

-- Assinatura nova (filtro de vagas): recria a busca.
drop function public.search_matches(
  double precision, double precision, double precision, uuid,
  public.match_modality, public.skill_level, timestamptz, timestamptz, integer
);

create or replace function public.search_matches(
  _lat double precision default null,
  _lng double precision default null,
  _radius_km double precision default 25,
  _city_id uuid default null,
  _modality public.match_modality default null,
  _skill_level public.skill_level default null,
  _from timestamptz default null,
  _to timestamptz default null,
  _limit integer default 100,
  _only_available boolean default false
)
returns setof public.match_listings
language sql
stable
security invoker
set search_path = ''
as $$
  select ml.*
  from public.match_listings ml
  join public.venues v on v.id = ml.venue_id
  where ml.status = 'scheduled'
    and ml.visibility = 'public'
    and ml.starts_at >= coalesce(_from, now())
    and (_to is null or ml.starts_at <= _to)
    and (_city_id is null or ml.city_id = _city_id)
    and (_modality is null or ml.modality = _modality)
    and (_skill_level is null or ml.skill_level is null or ml.skill_level = _skill_level)
    and (not coalesce(_only_available, false) or ml.confirmed_count < ml.capacity)
    and (
      _lat is null or _lng is null
      or extensions.st_dwithin(
        v.location,
        extensions.st_setsrid(extensions.st_makepoint(_lng, _lat), 4326)::extensions.geography,
        least(greatest(coalesce(_radius_km, 25), 1), 200) * 1000
      )
    )
  order by ml.starts_at
  limit least(greatest(coalesce(_limit, 100), 1), 200);
$$;

grant execute on function public.search_matches(
  double precision, double precision, double precision, uuid,
  public.match_modality, public.skill_level, timestamptz, timestamptz, integer, boolean
) to anon, authenticated;

-- Recria para acompanhar as colunas novas da view.
create or replace function public.get_match_by_invite(_token text)
returns setof public.match_listings
language sql
stable
security definer
set search_path = ''
as $$
  select ml.*
  from public.match_listings ml
  join public.match_invites i on i.match_id = ml.id
  where i.token = _token
  limit 1;
$$;

-- ---------------------------------------------------------------------
-- Realtime: lista de presença e escalação atualizam na tela da partida.
-- ---------------------------------------------------------------------
alter publication supabase_realtime add table public.match_participants, public.team_members;
