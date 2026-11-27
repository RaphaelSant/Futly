-- =====================================================================
-- FUTLY — Migration 0001: fundação (cidades, papéis, perfis, avatares)
-- =====================================================================
-- Decisões:
--  * Papéis administrativos ficam em `user_roles`, tabela que o cliente NÃO
--    consegue escrever (sem policies de escrita). Nunca em campo do perfil.
--  * O perfil é criado automaticamente por trigger em `auth.users`.
--  * O usuário só pode atualizar colunas explicitamente liberadas (GRANT por coluna).
-- =====================================================================

-- ---------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------
create type public.player_position as enum ('goalkeeper', 'defender', 'midfielder', 'forward', 'any');
create type public.dominant_foot as enum ('right', 'left', 'both');
create type public.skill_level as enum ('beginner', 'intermediate', 'advanced');
create type public.profile_visibility as enum ('public', 'authenticated', 'private');
create type public.platform_role as enum ('admin', 'moderator');

-- ---------------------------------------------------------------------
-- Utilitário: updated_at automático
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- Papéis da plataforma
-- ---------------------------------------------------------------------
create table public.user_roles (
  user_id    uuid not null references auth.users (id) on delete cascade,
  role       public.platform_role not null,
  granted_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (user_id, role)
);

comment on table public.user_roles is
  'Papéis administrativos. Escrita somente via service_role/SQL administrativo.';

alter table public.user_roles enable row level security;

-- Verifica papel do usuário autenticado. SECURITY DEFINER para não depender
-- de RLS de user_roles e evitar recursão em policies.
create or replace function public.has_role(_role public.platform_role)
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

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_role('admin'::public.platform_role);
$$;

-- anon precisa executar: policies de leitura pública chamam is_admin() (retorna false sem sessão).
revoke execute on function public.has_role(public.platform_role) from public;
revoke execute on function public.is_admin() from public;
grant execute on function public.has_role(public.platform_role) to anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;

create policy "user_roles: usuário vê os próprios papéis"
  on public.user_roles for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "user_roles: admin vê todos"
  on public.user_roles for select
  to authenticated
  using ((select public.is_admin()));

-- Sem policies de INSERT/UPDATE/DELETE: o cliente não altera papéis.
revoke insert, update, delete, truncate on public.user_roles from anon, authenticated;

-- ---------------------------------------------------------------------
-- Cidades
-- ---------------------------------------------------------------------
create table public.cities (
  id           uuid primary key default gen_random_uuid(),
  name         text not null check (char_length(trim(name)) between 2 and 120),
  state_code   char(2) not null check (state_code ~ '^[A-Z]{2}$'),
  country_code char(2) not null default 'BR' check (country_code ~ '^[A-Z]{2}$'),
  slug         text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  is_active    boolean not null default true,
  created_at   timestamptz not null default now(),
  unique (country_code, state_code, name)
);

create index cities_active_name_idx on public.cities (name) where is_active;

alter table public.cities enable row level security;

create policy "cities: leitura de cidades ativas"
  on public.cities for select
  to anon, authenticated
  using (is_active or (select public.is_admin()));

create policy "cities: admin insere"
  on public.cities for insert
  to authenticated
  with check ((select public.is_admin()));

create policy "cities: admin atualiza"
  on public.cities for update
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

revoke delete, truncate on public.cities from anon, authenticated;

-- ---------------------------------------------------------------------
-- Perfis
-- ---------------------------------------------------------------------
create table public.profiles (
  id                 uuid primary key references auth.users (id) on delete cascade,
  display_name       text not null check (char_length(trim(display_name)) between 2 and 60),
  username           text not null,
  avatar_path        text check (avatar_path is null or char_length(avatar_path) <= 255),
  city_id            uuid references public.cities (id) on delete set null,
  neighborhood       text check (neighborhood is null or char_length(neighborhood) <= 80),
  preferred_position public.player_position,
  dominant_foot      public.dominant_foot,
  skill_level        public.skill_level,
  bio                text check (bio is null or char_length(bio) <= 280),
  visibility         public.profile_visibility not null default 'authenticated',
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  constraint profiles_username_format check (username ~ '^[a-z0-9_]{3,30}$'),
  -- o avatar precisa estar na pasta do próprio usuário no bucket
  constraint profiles_avatar_path_owner check (
    avatar_path is null or avatar_path like id::text || '/%'
  )
);

create unique index profiles_username_key on public.profiles (username);
create index profiles_city_idx on public.profiles (city_id);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;

create policy "profiles: leitura conforme visibilidade"
  on public.profiles for select
  to anon, authenticated
  using (
    visibility = 'public'
    or (visibility = 'authenticated' and (select auth.uid()) is not null)
    or id = (select auth.uid())
    or (select public.is_admin())
  );

create policy "profiles: usuário atualiza o próprio perfil"
  on public.profiles for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Inserção somente pelo trigger; exclusão via exclusão da conta (cascade).
revoke insert, delete, truncate on public.profiles from anon, authenticated;
-- Atualização limitada às colunas editáveis pelo usuário.
revoke update on public.profiles from anon, authenticated;
grant update (
  display_name, username, avatar_path, city_id, neighborhood,
  preferred_position, dominant_foot, skill_level, bio, visibility
) on public.profiles to authenticated;

-- Cria o perfil quando um usuário se cadastra.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  _display_name text;
begin
  _display_name := nullif(trim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), '');
  if _display_name is null or char_length(_display_name) < 2 then
    _display_name := 'Jogador';
  end if;

  insert into public.profiles (id, display_name, username)
  values (
    new.id,
    left(_display_name, 60),
    -- username provisório e único; o usuário pode alterá-lo depois
    'jogador_' || substr(replace(new.id::text, '-', ''), 1, 12)
  );
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Disponibilidade de username sem expor perfis privados.
create or replace function public.is_username_available(_username text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select _username ~ '^[a-z0-9_]{3,30}$'
     and not exists (
       select 1 from public.profiles p
       where p.username = _username
         and p.id <> coalesce((select auth.uid()), '00000000-0000-0000-0000-000000000000'::uuid)
     );
$$;

revoke execute on function public.is_username_available(text) from public, anon;
grant execute on function public.is_username_available(text) to authenticated;

-- ---------------------------------------------------------------------
-- Storage: avatares
-- Caminho obrigatório: {user_id}/{arquivo}. Leitura pública (URL não listável),
-- escrita apenas na própria pasta. Limite de 2 MB e somente imagens.
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "avatars: usuário envia para a própria pasta"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "avatars: usuário atualiza os próprios arquivos"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "avatars: usuário remove os próprios arquivos"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "avatars: usuário lista os próprios arquivos"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
