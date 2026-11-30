-- =====================================================================
-- FUTLY — Migration 0005: locais e partidas (Etapa 2)
-- =====================================================================
-- Decisões (propostas do roadmap, ver docs/ROADMAP.md):
--  * Partidas públicas podem ser vistas sem login; participar exige login
--    (inscrições chegam na Etapa 3).
--  * Partidas privadas: acesso por link com token (`match_invites`), lido
--    apenas pelo organizador; visitantes abrem via RPC get_match_by_invite.
--  * Locais: pós-moderação. Entram como `approved` e o admin pode rejeitar
--    (o cliente não escreve `moderation_status`).
--  * Coordenadas guardadas como lat/lng; `location` (PostGIS geography) é
--    coluna gerada, com índice GiST para busca por raio.
--  * Partida não é apagada: o organizador cancela (status `cancelled`).
-- =====================================================================

create extension if not exists postgis with schema extensions;

-- ---------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------
create type public.match_modality as enum ('society', 'futsal', 'field', 'beach');
create type public.moderation_status as enum ('pending', 'approved', 'rejected');
create type public.match_visibility as enum ('public', 'private');
create type public.match_status as enum ('scheduled', 'cancelled', 'finished');
create type public.team_formation_method as enum ('draw', 'arrival_order', 'manual');

-- ---------------------------------------------------------------------
-- Helper: nome público do organizador
-- Exibido nos cards de partida mesmo quando o perfil não é público
-- (o organizador escolheu publicar a partida). Só o display_name.
-- ---------------------------------------------------------------------
create or replace function private.profile_display_name(_user_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.display_name from public.profiles p where p.id = _user_id;
$$;

revoke execute on function private.profile_display_name(uuid) from public;
grant execute on function private.profile_display_name(uuid) to anon, authenticated, service_role;

-- ---------------------------------------------------------------------
-- Locais
-- ---------------------------------------------------------------------
create table public.venues (
  id                uuid primary key default gen_random_uuid(),
  name              text not null check (char_length(trim(name)) between 2 and 80),
  description       text check (description is null or char_length(description) <= 500),
  address           text not null check (char_length(trim(address)) between 3 and 160),
  neighborhood      text check (neighborhood is null or char_length(neighborhood) <= 80),
  city_id           uuid not null references public.cities (id) on delete restrict,
  latitude          double precision not null check (latitude between -90 and 90),
  longitude         double precision not null check (longitude between -180 and 180),
  location          extensions.geography(Point, 4326) generated always as (
                      extensions.st_setsrid(extensions.st_makepoint(longitude, latitude), 4326)::extensions.geography
                    ) stored,
  venue_type        public.match_modality not null,
  created_by        uuid default auth.uid() references auth.users (id) on delete set null,
  moderation_status public.moderation_status not null default 'approved',
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index venues_location_idx on public.venues using gist (location);
create index venues_city_idx on public.venues (city_id);
create index venues_created_by_idx on public.venues (created_by);

create trigger venues_set_updated_at
  before update on public.venues
  for each row execute function public.set_updated_at();

alter table public.venues enable row level security;

create policy "venues: leitura de locais aprovados, próprios ou admin"
  on public.venues for select
  to anon, authenticated
  using (
    moderation_status = 'approved'
    or created_by = (select auth.uid())
    or (select private.is_admin())
  );

create policy "venues: usuário cadastra local"
  on public.venues for insert
  to authenticated
  with check (created_by = (select auth.uid()));

create policy "venues: criador ou admin atualiza"
  on public.venues for update
  to authenticated
  using (created_by = (select auth.uid()) or (select private.is_admin()))
  with check (created_by = (select auth.uid()) or (select private.is_admin()));

-- Colunas que o cliente pode escrever. moderation_status/created_by ficam de fora.
revoke insert, update, delete, truncate on public.venues from anon, authenticated;
grant insert (name, description, address, neighborhood, city_id, latitude, longitude, venue_type)
  on public.venues to authenticated;
grant update (name, description, address, neighborhood, city_id, latitude, longitude, venue_type)
  on public.venues to authenticated;

-- ---------------------------------------------------------------------
-- Partidas
-- ---------------------------------------------------------------------
create table public.matches (
  id                    uuid primary key default gen_random_uuid(),
  organizer_id          uuid not null default auth.uid() references auth.users (id) on delete cascade,
  venue_id              uuid not null references public.venues (id) on delete restrict,
  title                 text not null check (char_length(trim(title)) between 3 and 80),
  description           text check (description is null or char_length(description) <= 1000),
  modality              public.match_modality not null,
  starts_at             timestamptz not null,
  ends_at               timestamptz not null,
  capacity              smallint not null check (capacity between 2 and 60),
  skill_level           public.skill_level, -- null = todos os níveis
  price_cents           integer check (price_cents is null or price_cents between 0 and 100000),
  currency              char(3) not null default 'BRL' check (currency = 'BRL'),
  visibility            public.match_visibility not null default 'public',
  status                public.match_status not null default 'scheduled',
  team_formation_method public.team_formation_method not null default 'draw',
  rules                 text check (rules is null or char_length(rules) <= 1000),
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  constraint matches_ends_after_start check (ends_at > starts_at),
  constraint matches_max_duration check (ends_at <= starts_at + interval '12 hours')
);

-- Descoberta: partidas públicas agendadas ordenadas por data.
create index matches_public_upcoming_idx on public.matches (starts_at)
  where status = 'scheduled' and visibility = 'public';
create index matches_organizer_idx on public.matches (organizer_id, starts_at desc);
create index matches_venue_idx on public.matches (venue_id);

create trigger matches_set_updated_at
  before update on public.matches
  for each row execute function public.set_updated_at();

-- Regras que dependem de now() ou do estado anterior (não cabem em CHECK).
-- Mensagens com prefixo FUTLY: são traduzidas no cliente.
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

create trigger matches_validate
  before insert or update on public.matches
  for each row execute function public.validate_match();

alter table public.matches enable row level security;

create policy "matches: leitura de públicas, próprias ou admin"
  on public.matches for select
  to anon, authenticated
  using (
    visibility = 'public'
    or organizer_id = (select auth.uid())
    or (select private.is_admin())
  );

-- O local precisa ser visível para quem cria (aprovado ou do próprio usuário).
create policy "matches: usuário cria partida como organizador"
  on public.matches for insert
  to authenticated
  with check (
    organizer_id = (select auth.uid())
    and exists (select 1 from public.venues v where v.id = venue_id)
  );

create policy "matches: organizador ou admin atualiza"
  on public.matches for update
  to authenticated
  using (organizer_id = (select auth.uid()) or (select private.is_admin()))
  with check (
    (organizer_id = (select auth.uid()) or (select private.is_admin()))
    and exists (select 1 from public.venues v where v.id = venue_id)
  );

revoke insert, update, delete, truncate on public.matches from anon, authenticated;
grant insert (
  venue_id, title, description, modality, starts_at, ends_at, capacity, skill_level,
  price_cents, visibility, team_formation_method, rules
) on public.matches to authenticated;
grant update (
  venue_id, title, description, modality, starts_at, ends_at, capacity, skill_level,
  price_cents, visibility, team_formation_method, rules, status
) on public.matches to authenticated;

-- ---------------------------------------------------------------------
-- Convites (link com token). Só o organizador lê o token.
-- ---------------------------------------------------------------------
create table public.match_invites (
  match_id   uuid primary key references public.matches (id) on delete cascade,
  token      text not null unique default replace(gen_random_uuid()::text, '-', ''),
  created_at timestamptz not null default now()
);

alter table public.match_invites enable row level security;

create policy "match_invites: organizador lê o convite"
  on public.match_invites for select
  to authenticated
  using (
    exists (
      select 1 from public.matches m
      where m.id = match_id and m.organizer_id = (select auth.uid())
    )
  );

revoke insert, update, delete, truncate on public.match_invites from anon, authenticated;

create or replace function public.create_match_invite()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.match_invites (match_id) values (new.id);
  return new;
end;
$$;

revoke execute on function public.create_match_invite() from public, anon, authenticated;

create trigger matches_create_invite
  after insert on public.matches
  for each row execute function public.create_match_invite();

-- ---------------------------------------------------------------------
-- Auditoria (spec 9.4): mudanças de capacidade, horário, local e status.
-- Sem acesso de escrita para clientes; admin lê.
-- ---------------------------------------------------------------------
create table public.audit_logs (
  id          uuid primary key default gen_random_uuid(),
  actor_id    uuid references auth.users (id) on delete set null,
  entity_type text not null,
  entity_id   uuid not null,
  action      text not null,
  old_values  jsonb,
  new_values  jsonb,
  created_at  timestamptz not null default now()
);

create index audit_logs_entity_idx on public.audit_logs (entity_type, entity_id, created_at desc);
create index audit_logs_actor_idx on public.audit_logs (actor_id);

alter table public.audit_logs enable row level security;

create policy "audit_logs: admin lê"
  on public.audit_logs for select
  to authenticated
  using ((select private.is_admin()));

revoke insert, update, delete, truncate on public.audit_logs from anon, authenticated;

create or replace function public.audit_match_changes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  _old jsonb := jsonb_build_object(
    'status', old.status, 'capacity', old.capacity, 'starts_at', old.starts_at,
    'ends_at', old.ends_at, 'venue_id', old.venue_id, 'visibility', old.visibility);
  _new jsonb := jsonb_build_object(
    'status', new.status, 'capacity', new.capacity, 'starts_at', new.starts_at,
    'ends_at', new.ends_at, 'venue_id', new.venue_id, 'visibility', new.visibility);
begin
  if _old is distinct from _new then
    insert into public.audit_logs (actor_id, entity_type, entity_id, action, old_values, new_values)
    values (
      (select auth.uid()), 'match', new.id,
      case when new.status = 'cancelled' and old.status <> 'cancelled' then 'cancel' else 'update' end,
      _old, _new
    );
  end if;
  return new;
end;
$$;

revoke execute on function public.audit_match_changes() from public, anon, authenticated;

create trigger matches_audit
  after update on public.matches
  for each row execute function public.audit_match_changes();

-- ---------------------------------------------------------------------
-- Listagem: partida + local + cidade + nome do organizador.
-- security_invoker: respeita o RLS de matches/venues de quem consulta.
-- ---------------------------------------------------------------------
create view public.match_listings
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
  c.state_code
from public.matches m
join public.venues v on v.id = m.venue_id
join public.cities c on c.id = v.city_id;

grant select on public.match_listings to anon, authenticated;

-- Busca de partidas futuras com filtros e raio (PostGIS). SECURITY INVOKER:
-- o RLS decide o que cada um vê (visitante: só públicas).
create or replace function public.search_matches(
  _lat double precision default null,
  _lng double precision default null,
  _radius_km double precision default 25,
  _city_id uuid default null,
  _modality public.match_modality default null,
  _skill_level public.skill_level default null,
  _from timestamptz default null,
  _to timestamptz default null,
  _limit integer default 100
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
  public.match_modality, public.skill_level, timestamptz, timestamptz, integer
) to anon, authenticated;

-- Abre partida (inclusive privada) por token de convite. SECURITY DEFINER
-- de propósito: quem tem o link vê a partida, mesmo sem login (decisão do
-- roadmap). Retorna no máximo 1 linha e só para token exato.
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

revoke execute on function public.get_match_by_invite(text) from public;
grant execute on function public.get_match_by_invite(text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- Cidades: piloto em Rondônia. Remove as cidades fictícias do seed
-- e cadastra os 52 municípios de RO.
-- ---------------------------------------------------------------------
delete from public.cities where state_code <> 'RO';

insert into public.cities (name, state_code, slug) values
  ('Alta Floresta D''Oeste', 'RO', 'alta-floresta-doeste-ro'),
  ('Alto Alegre dos Parecis', 'RO', 'alto-alegre-dos-parecis-ro'),
  ('Alto Paraíso', 'RO', 'alto-paraiso-ro'),
  ('Alvorada D''Oeste', 'RO', 'alvorada-doeste-ro'),
  ('Ariquemes', 'RO', 'ariquemes-ro'),
  ('Buritis', 'RO', 'buritis-ro'),
  ('Cabixi', 'RO', 'cabixi-ro'),
  ('Cacaulândia', 'RO', 'cacaulandia-ro'),
  ('Cacoal', 'RO', 'cacoal-ro'),
  ('Campo Novo de Rondônia', 'RO', 'campo-novo-de-rondonia-ro'),
  ('Candeias do Jamari', 'RO', 'candeias-do-jamari-ro'),
  ('Castanheiras', 'RO', 'castanheiras-ro'),
  ('Cerejeiras', 'RO', 'cerejeiras-ro'),
  ('Chupinguaia', 'RO', 'chupinguaia-ro'),
  ('Colorado do Oeste', 'RO', 'colorado-do-oeste-ro'),
  ('Corumbiara', 'RO', 'corumbiara-ro'),
  ('Costa Marques', 'RO', 'costa-marques-ro'),
  ('Cujubim', 'RO', 'cujubim-ro'),
  ('Espigão D''Oeste', 'RO', 'espigao-doeste-ro'),
  ('Governador Jorge Teixeira', 'RO', 'governador-jorge-teixeira-ro'),
  ('Guajará-Mirim', 'RO', 'guajara-mirim-ro'),
  ('Itapuã do Oeste', 'RO', 'itapua-do-oeste-ro'),
  ('Jaru', 'RO', 'jaru-ro'),
  ('Ji-Paraná', 'RO', 'ji-parana-ro'),
  ('Machadinho D''Oeste', 'RO', 'machadinho-doeste-ro'),
  ('Ministro Andreazza', 'RO', 'ministro-andreazza-ro'),
  ('Mirante da Serra', 'RO', 'mirante-da-serra-ro'),
  ('Monte Negro', 'RO', 'monte-negro-ro'),
  ('Nova Brasilândia D''Oeste', 'RO', 'nova-brasilandia-doeste-ro'),
  ('Nova Mamoré', 'RO', 'nova-mamore-ro'),
  ('Nova União', 'RO', 'nova-uniao-ro'),
  ('Novo Horizonte do Oeste', 'RO', 'novo-horizonte-do-oeste-ro'),
  ('Ouro Preto do Oeste', 'RO', 'ouro-preto-do-oeste-ro'),
  ('Parecis', 'RO', 'parecis-ro'),
  ('Pimenta Bueno', 'RO', 'pimenta-bueno-ro'),
  ('Pimenteiras do Oeste', 'RO', 'pimenteiras-do-oeste-ro'),
  ('Porto Velho', 'RO', 'porto-velho-ro'),
  ('Presidente Médici', 'RO', 'presidente-medici-ro'),
  ('Primavera de Rondônia', 'RO', 'primavera-de-rondonia-ro'),
  ('Rio Crespo', 'RO', 'rio-crespo-ro'),
  ('Rolim de Moura', 'RO', 'rolim-de-moura-ro'),
  ('Santa Luzia D''Oeste', 'RO', 'santa-luzia-doeste-ro'),
  ('São Felipe D''Oeste', 'RO', 'sao-felipe-doeste-ro'),
  ('São Francisco do Guaporé', 'RO', 'sao-francisco-do-guapore-ro'),
  ('São Miguel do Guaporé', 'RO', 'sao-miguel-do-guapore-ro'),
  ('Seringueiras', 'RO', 'seringueiras-ro'),
  ('Teixeirópolis', 'RO', 'teixeiropolis-ro'),
  ('Theobroma', 'RO', 'theobroma-ro'),
  ('Urupá', 'RO', 'urupa-ro'),
  ('Vale do Anari', 'RO', 'vale-do-anari-ro'),
  ('Vale do Paraíso', 'RO', 'vale-do-paraiso-ro'),
  ('Vilhena', 'RO', 'vilhena-ro')
on conflict do nothing;
