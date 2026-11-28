-- =====================================================================
-- FUTLY — Migration 0003: username provisório sem colisão
-- =====================================================================
-- O username provisório era 'jogador_' + 12 primeiros hex do UUID. Dois UUIDs
-- com o mesmo prefixo faziam o cadastro do segundo usuário falhar com
-- unique_violation em profiles_username_key.
--
-- Agora: tenta primeiro o prefixo do UUID (mesmo formato de antes); se o
-- username já existir, gera 12 hex aleatórios e tenta de novo. Colisões
-- concorrentes são tratadas capturando unique_violation apenas da constraint
-- de username — qualquer outro erro (ex.: PK duplicada) continua sendo lançado.
-- =====================================================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  _display_name text;
  _suffix       text := substr(replace(new.id::text, '-', ''), 1, 12);
  _constraint   text;
  _attempt      int := 0;
begin
  _display_name := nullif(trim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), '');
  if _display_name is null or char_length(_display_name) < 2 then
    _display_name := 'Jogador';
  end if;

  loop
    begin
      -- username provisório e único; o usuário pode alterá-lo depois
      insert into public.profiles (id, display_name, username)
      values (new.id, left(_display_name, 60), 'jogador_' || _suffix);
      return new;
    exception when unique_violation then
      get stacked diagnostics _constraint = constraint_name;
      _attempt := _attempt + 1;
      if _constraint <> 'profiles_username_key' or _attempt >= 10 then
        raise;
      end if;
      _suffix := substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);
    end;
  end loop;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
