-- =============================================================================
-- Profilok és szerepkörök (6. feladat)
--
-- Minden felhasználónak (az anonimnak is) egy profilja van. A szerepkör
-- (anonim / host / admin) itt, az adatbázisban él: a felhasználó nem tudja
-- átírni, és minden jogosultsági szabály ebből dolgozik.
-- =============================================================================

-- Új függvényt alapból senki ne futtathasson. A Postgres magától mindenkinek
-- (PUBLIC) megengedné, a bejelentkezés nélküli látogatónak is. Így minden
-- függvényhez kifejezett GRANT kell, és egy elfelejtett GRANT hibát okoz,
-- nem biztonsági rést.
alter default privileges for role postgres revoke execute on functions from public;

-- Belső séma a segédfüggvényeknek. Az API csak a "public" sémát teszi elérhetővé,
-- ezért az app ezeket nem hívhatja közvetlenül, az RLS szabályok viszont igen.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- Kis- és nagybetűt nem megkülönböztető szöveg (a felhasználónevekhez)
create extension if not exists citext with schema extensions;


-- -----------------------------------------------------------------------------
-- Szerepkörök
-- Az 'anonymous' az app anonim felhasználója. NEM azonos a Postgres "anon"
-- szerepkörével (az a bejelentkezés nélküli kérés)!
-- -----------------------------------------------------------------------------
create type public.user_role as enum ('anonymous', 'host', 'admin');


-- -----------------------------------------------------------------------------
-- Profilok
-- -----------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.user_role not null default 'anonymous',
  -- Üres, amíg a felhasználó nem választ nevet (7. feladat: onboarding)
  display_name extensions.citext unique,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- 3–24 karakter: betű (ékezetes is), szám, szóköz, pont, kötőjel, aláhúzás.
  -- Betűvel vagy számmal kezdődik és végződik, és nincs benne dupla szóköz.
  constraint profiles_display_name_format check (
    display_name is null
    or (
      display_name::text ~ '^[[:alnum:]][[:alnum:] ._-]{1,22}[[:alnum:]]$'
      and display_name::text !~ '  '
    )
  )
);

comment on table public.profiles is 'Felhasználói profilok: szerepkör és megjelenített név';

-- „Egyetlen admin” szabály: legfeljebb EGY sor lehet, ahol role = 'admin'
create unique index profiles_single_admin on public.profiles (role) where role = 'admin';


-- -----------------------------------------------------------------------------
-- Az updated_at mező automatikus frissítése minden módosításkor
-- -----------------------------------------------------------------------------
create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();


-- -----------------------------------------------------------------------------
-- Profil létrehozása minden új felhasználóhoz
--
-- Az Auth szolgáltatás írja az auth.users táblát, ez a trigger ugyanabban a
-- lépésben létrehozza a profilt. Szándékosan egyszerű: ha hibázna, senki nem
-- tudna belépni. A szerepkör mindig 'anonymous', hostot csak az admin nevez ki.
-- -----------------------------------------------------------------------------
create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- A trigger előtt létrejött felhasználóknak is legyen profiljuk
insert into public.profiles (id)
select id from auth.users
on conflict (id) do nothing;


-- -----------------------------------------------------------------------------
-- Segédfüggvények az RLS szabályokhoz
-- -----------------------------------------------------------------------------

-- Aktív admin-e a bejelentkezett felhasználó?
-- SECURITY DEFINER: a profilt az RLS megkerülésével olvassa. Enélkül a profiles
-- szabálya önmagát hívná (végtelen ciklus).
create function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = 'admin'
      and is_active
  );
$$;

-- Kétlépcsős azonosítással (2FA) lépett be? A token "aal" mezője:
-- aal1 = jelszó vagy anonim belépés, aal2 = jelszó + hitelesítő app kódja (8. feladat).
create function private.has_aal2()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2';
$$;

grant execute on function private.is_admin() to authenticated;
grant execute on function private.has_aal2() to authenticated;


-- -----------------------------------------------------------------------------
-- Jogosultságok: a tábla „nulláról” indul, és csak azt engedjük, ami kell
-- -----------------------------------------------------------------------------
alter table public.profiles enable row level security;

revoke all on table public.profiles from anon, authenticated, service_role;

-- Csak olvasás. Írni a trigger és a szerveroldali függvények (RPC) tudnak.
grant select on table public.profiles to authenticated;

-- Ki kit láthat? Egyetlen szabályban, mert a külön szabályokat a Postgres mind
-- kiértékelné (lassabb). A későbbi feladatok ezt bővítik (alter policy).
create policy profiles_select
  on public.profiles for select
  to authenticated
  using (
    -- 1. mindenki a saját profilját
    id = (select auth.uid())
    -- 2. mindenki az aktív hostokat (és az admint, aki szintén host): ez lesz a hostlista
    or (role in ('host', 'admin') and is_active)
    -- 3. az admin, 2FA-val, mindenkit (dashboard, 9. feladat)
    or ((select private.is_admin()) and (select private.has_aal2()))
  );
