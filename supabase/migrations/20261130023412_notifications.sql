-- =====================================================================
-- FUTLY — Migration 0008: notificações dentro do app (Etapa 3)
-- =====================================================================
-- Decisões:
--  * Notificações persistentes no banco (spec 10): Realtime só avisa a tela
--    aberta; a tabela guarda o histórico e o "não lido".
--  * Geradas por triggers/RPCs no servidor; o cliente só lê as próprias e
--    marca como lidas (GRANT UPDATE só em read_at).
--  * Eventos: promoção da lista de espera, partida alterada (horário/local),
--    partida cancelada e times montados.
--  * Textos com horário de Rondônia (America/Porto_Velho), cidade piloto.
--  * E-mail e push ficam para depois (Edge Function + Expo Notifications).
-- =====================================================================

create table public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  type       text not null check (type in (
               'promoted_from_waitlist', 'match_updated', 'match_cancelled', 'teams_ready')),
  match_id   uuid references public.matches (id) on delete cascade,
  title      text not null check (char_length(title) <= 120),
  body       text not null check (char_length(body) <= 300),
  read_at    timestamptz,
  created_at timestamptz not null default now()
);

create index notifications_user_created_idx on public.notifications (user_id, created_at desc);
create index notifications_user_unread_idx on public.notifications (user_id) where read_at is null;
create index notifications_match_idx on public.notifications (match_id);

alter table public.notifications enable row level security;

create policy "notifications: usuário lê as próprias"
  on public.notifications for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "notifications: usuário marca as próprias como lidas"
  on public.notifications for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke insert, update, delete, truncate on public.notifications from anon, authenticated;
grant update (read_at) on public.notifications to authenticated;

-- ---------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------
create or replace function private.format_match_time(_starts_at timestamptz)
returns text
language sql
stable
set search_path = ''
as $$
  select to_char(_starts_at at time zone 'America/Porto_Velho', 'DD/MM "às" HH24:MI');
$$;

revoke execute on function private.format_match_time(timestamptz) from public, anon, authenticated;

-- Notifica todos os inscritos ativos da partida, exceto quem fez a ação.
create or replace function private.notify_match_participants(
  _match_id uuid,
  _type text,
  _title text,
  _body text
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notifications (user_id, type, match_id, title, body)
  select p.user_id, _type, _match_id, _title, _body
  from public.match_participants p
  where p.match_id = _match_id
    and p.status in ('confirmed', 'waitlisted', 'checked_in')
    and p.user_id is distinct from (select auth.uid());
$$;

revoke execute on function private.notify_match_participants(uuid, text, text, text)
  from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Promoção da lista de espera
-- ---------------------------------------------------------------------
create or replace function public.notify_waitlist_promotion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  _match public.matches%rowtype;
begin
  if old.status = 'waitlisted' and new.status = 'confirmed' then
    select * into _match from public.matches m where m.id = new.match_id;
    insert into public.notifications (user_id, type, match_id, title, body)
    values (
      new.user_id, 'promoted_from_waitlist', new.match_id,
      'Você entrou na partida!',
      format('Abriu uma vaga em "%s" (%s). Sua presença está confirmada.',
             _match.title, private.format_match_time(_match.starts_at))
    );
  end if;
  return new;
end;
$$;

revoke execute on function public.notify_waitlist_promotion() from public, anon, authenticated;

create trigger match_participants_notify_promotion
  after update of status on public.match_participants
  for each row execute function public.notify_waitlist_promotion();

-- ---------------------------------------------------------------------
-- Partida alterada ou cancelada
-- ---------------------------------------------------------------------
create or replace function public.notify_match_changes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  _venue text;
begin
  if new.status = 'cancelled' and old.status <> 'cancelled' then
    perform private.notify_match_participants(
      new.id, 'match_cancelled',
      'Partida cancelada',
      format('O organizador cancelou "%s" (%s).', new.title, private.format_match_time(old.starts_at))
    );
    return new;
  end if;

  if new.status = 'scheduled'
     and (new.starts_at is distinct from old.starts_at
          or new.ends_at is distinct from old.ends_at
          or new.venue_id is distinct from old.venue_id) then
    select v.name into _venue from public.venues v where v.id = new.venue_id;
    perform private.notify_match_participants(
      new.id, 'match_updated',
      'Partida alterada',
      format('"%s" agora é %s em %s. Confira os detalhes.',
             new.title, private.format_match_time(new.starts_at), _venue)
    );
  end if;
  return new;
end;
$$;

revoke execute on function public.notify_match_changes() from public, anon, authenticated;

create trigger matches_notify_changes
  after update on public.matches
  for each row execute function public.notify_match_changes();

-- ---------------------------------------------------------------------
-- Times montados: avisa quem entrou em um time. Substitui o aviso anterior
-- não lido do mesmo jogador na mesma partida, para não acumular.
-- ---------------------------------------------------------------------
create or replace function public.notify_teams_ready()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.notifications n
   using new_members changed
   where n.match_id = changed.match_id
     and n.user_id = changed.user_id
     and n.type = 'teams_ready'
     and n.read_at is null;

  insert into public.notifications (user_id, type, match_id, title, body)
  select tm.user_id, 'teams_ready', tm.match_id,
         'Times definidos',
         format('Você está no %s em "%s" (%s).', t.name, m.title, private.format_match_time(m.starts_at))
  from new_members tm
  join public.teams t on t.id = tm.team_id
  join public.matches m on m.id = tm.match_id
  where tm.user_id is distinct from (select auth.uid());
  return null;
end;
$$;

revoke execute on function public.notify_teams_ready() from public, anon, authenticated;

create trigger team_members_notify_ready
  after insert on public.team_members
  referencing new table as new_members
  for each statement execute function public.notify_teams_ready();

-- ---------------------------------------------------------------------
-- Realtime: o sino do app atualiza na hora (RLS: cada um recebe as suas).
-- ---------------------------------------------------------------------
alter publication supabase_realtime add table public.notifications;
