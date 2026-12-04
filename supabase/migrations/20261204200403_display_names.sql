-- =============================================================================
-- Felhasználónevek: foglalt nevek és a névváltoztatás (6. feladat)
--
-- A nevet az app nem írhatja közvetlenül a profiles táblába. Erre egyetlen
-- szerveroldali függvény (RPC) van: public.update_display_name. Ez ellenőrzi a
-- formátumot, a foglalt neveket és az egyediséget, és érthető hibakódot ad.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Foglalt nevek (pl. „admin”): ezeket senki nem választhatja
-- -----------------------------------------------------------------------------
create table public.reserved_names (
  name extensions.citext primary key,
  created_at timestamptz not null default now()
);

comment on table public.reserved_names is 'Foglalt felhasználónevek (kis- és nagybetűtől függetlenül)';

alter table public.reserved_names enable row level security;

-- Nincs GRANT és nincs szabály: az app nem éri el közvetlenül. Csak az
-- update_display_name olvassa (és a 9. feladattól az admin dashboard kezeli).
revoke all on table public.reserved_names from anon, authenticated, service_role;

insert into public.reserved_names (name) values
  ('admin'),
  ('administrator'),
  ('adminisztrátor'),
  ('anonim'),
  ('anonym'),
  ('anonymous'),
  ('aura'),
  ('aura team'),
  ('host'),
  ('moderator'),
  ('moderátor'),
  ('root'),
  ('staff'),
  ('support'),
  ('system'),
  ('rendszer');


-- -----------------------------------------------------------------------------
-- Névváltoztatás (RPC). Az app így hívja: supabase.rpc('update_display_name', { new_name })
--
-- Hibakódok (a hiba "message" mezője; a 7. feladatban ezeket fordítjuk le):
--   not_authenticated      – nincs bejelentkezve
--   display_name_invalid   – rossz formátum (hossz, tiltott karakter)
--   display_name_reserved  – foglalt név
--   display_name_taken     – már másé (kis- és nagybetűtől függetlenül)
--   profile_not_found      – nincs (aktív) profil
-- -----------------------------------------------------------------------------
create function public.update_display_name(new_name text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  -- A név eleji és végi szóközöket levágjuk
  v_name text := btrim(new_name);
begin
  if v_user_id is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  if v_name is null then
    raise exception 'display_name_invalid' using errcode = '22023';
  end if;

  -- Kisbetűsítve hasonlítunk. A citext saját „=” jele itt nem működne, mert a
  -- search_path üres, és a Postgres helyette a kis/nagybetű-érzékeny szöveges „=”-t használná.
  if exists (
    select 1 from public.reserved_names where lower(name::text) = lower(v_name)
  ) then
    raise exception 'display_name_reserved' using errcode = '22023';
  end if;

  -- A formátumot a tábla szabálya (profiles_display_name_format), az egyediséget
  -- az egyedi index ellenőrzi. Ha valamelyik elbukik, lent fordítjuk hibakódra.
  update public.profiles
  set display_name = v_name
  where id = v_user_id
    and is_active;

  if not found then
    raise exception 'profile_not_found' using errcode = 'P0001';
  end if;

  return v_name;
exception
  when check_violation then
    raise exception 'display_name_invalid' using errcode = '22023';
  when unique_violation then
    raise exception 'display_name_taken' using errcode = '23505';
end;
$$;

-- Csak bejelentkezett felhasználó hívhatja (a bejelentkezés nélküli "anon" nem)
revoke execute on function public.update_display_name(text) from public, anon;
grant execute on function public.update_display_name(text) to authenticated;
