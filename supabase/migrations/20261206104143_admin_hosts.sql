-- =============================================================================
-- Admin dashboard: a hostok kezelése (9b. feladat)
--
-- Öt új szerveroldali függvény (RPC). Mindegyik a private.require_admin()-nal
-- kezdődik: csak az aktív admin hívhatja, 2FA-val. Ha más hívja: 'forbidden'.
--
-- Ezek SECURITY DEFINER függvények (a létrehozójuk jogaival futnak), mert olyat
-- is elérnek, amit az admin az RLS szerint sem: a Supabase belső „auth” sémáját
-- (e-mail-címek, 2FA-faktorok, munkamenetek). Ezért mindegyik szándékosan kicsi,
-- és csak hostra (role = 'host') hat: az adminra és az anonim felhasználókra nem.
--
-- Az új host fiókját (e-mail + jelszó) nem itt hozzuk létre, hanem az
-- admin-create-host Edge Function: ahhoz a Supabase titkos kulcsa kell. Az Edge
-- Function a hívó admin nevében hívja az itteni admin_check_new_host és
-- admin_make_host függvényt, így a napló is az admint mutatja.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Segédfüggvény: szabad-e a név? Ha foglalt név (pl. 'admin'), vagy már valaki
-- használja (kis- és nagybetűtől függetlenül), hibát dob, ugyanazzal a kóddal,
-- mint a névváltoztatás (update_display_name). A formátumot a tábla szabálya
-- ellenőrzi (profiles_display_name_format), azt itt nem ismételjük meg.
-- -----------------------------------------------------------------------------
create function private.assert_display_name_free(new_name text)
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.reserved_names r where lower(r.name::text) = lower(new_name)
  ) then
    raise exception 'display_name_reserved' using errcode = '22023';
  end if;

  if exists (
    select 1 from public.profiles p where lower(p.display_name::text) = lower(new_name)
  ) then
    raise exception 'display_name_taken' using errcode = '23505';
  end if;
end;
$$;


-- -----------------------------------------------------------------------------
-- A hostok listája: név, e-mail-cím, aktív-e, be van-e állítva a 2FA-ja, és
-- mikor lépett be utoljára. Az aktívak elöl, név szerint.
--
-- Az app így hívja: supabase.rpc('admin_hosts')
-- -----------------------------------------------------------------------------
create function public.admin_hosts()
returns table (
  id uuid,
  email text,
  display_name text,
  is_active boolean,
  two_factor_enabled boolean,
  created_at timestamptz,
  last_sign_in_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();

  return query
    select
      p.id,
      u.email::text,
      p.display_name::text,
      p.is_active,
      -- A félbehagyott (nem igazolt) beállítás nem számít
      exists (
        select 1 from auth.mfa_factors f where f.user_id = p.id and f.status = 'verified'
      ),
      p.created_at,
      u.last_sign_in_at
    from public.profiles p
    join auth.users u on u.id = p.id
    where p.role = 'host'
    order by p.is_active desc, lower(p.display_name::text);
end;
$$;

comment on function public.admin_hosts() is
  'Admin dashboard: a hostok listája e-mail-címmel és 2FA-állapottal (csak admin, 2FA-val)';


-- -----------------------------------------------------------------------------
-- Új host, 1. lépés: ellenőrzés, MIELŐTT a fiók létrejön (az Edge Function hívja).
-- Admin hívja-e (2FA-val), szabad-e az e-mail-cím és a név?
--
-- Hibakódok: forbidden, email_taken, display_name_reserved, display_name_taken
-- -----------------------------------------------------------------------------
create function public.admin_check_new_host(new_email text, new_display_name text)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();

  if exists (select 1 from auth.users u where lower(u.email) = lower(btrim(new_email))) then
    raise exception 'email_taken' using errcode = '23505';
  end if;

  perform private.assert_display_name_free(btrim(new_display_name));
end;
$$;

comment on function public.admin_check_new_host(text, text) is
  'Új host: szabad-e az e-mail-cím és a név (csak admin, 2FA-val; az Edge Function hívja)';


-- -----------------------------------------------------------------------------
-- Új host, 2. lépés: a frissen létrehozott fiókból host lesz, a megadott névvel
-- (az Edge Function hívja, miután létrehozta a fiókot). A szerepkör-váltás a
-- naplóba kerül, módosítóként az admin nevével.
--
-- Csak olyan fiókra hat, amelyik e-mail-címmel jött létre, és még anonim
-- szerepkörű, név nélkül (azaz épp most hozta létre az admin). Mást nem lehet
-- vele hosttá tenni.
--
-- Hibakódok: forbidden, account_not_found, display_name_invalid,
--   display_name_reserved, display_name_taken
-- -----------------------------------------------------------------------------
create function public.admin_make_host(host_id uuid, new_display_name text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := btrim(new_display_name);
begin
  perform private.require_admin();

  if not exists (
    select 1
    from auth.users u
    join public.profiles p on p.id = u.id
    where u.id = host_id
      and u.email is not null
      and not u.is_anonymous
      and p.role = 'anonymous'
      and p.display_name is null
  ) then
    raise exception 'account_not_found' using errcode = 'P0001';
  end if;

  -- A hostnak mindig van neve (a hostlistában ezen látják)
  if v_name is null then
    raise exception 'display_name_invalid' using errcode = '22023';
  end if;

  perform private.assert_display_name_free(v_name);

  update public.profiles
  set role = 'host', display_name = v_name
  where id = host_id;
exception
  -- A formátumot a tábla szabálya, az egyediséget az egyedi index ellenőrzi
  when check_violation then
    raise exception 'display_name_invalid' using errcode = '22023';
  when unique_violation then
    raise exception 'display_name_taken' using errcode = '23505';
end;
$$;

comment on function public.admin_make_host(uuid, text) is
  'Új host: a frissen létrehozott fiók hosttá tétele (csak admin, 2FA-val; az Edge Function hívja)';


-- -----------------------------------------------------------------------------
-- Host letiltása vagy újraaktiválása. A változás a naplóba kerül (trigger).
--
-- Letiltáskor a host minden eszközén kijelentkezik: a munkameneteit töröljük,
-- így a belépése nem újítható meg. A már kiadott belépőjegye (access token)
-- legfeljebb egy óráig még érvényes, de az adatokhoz az RLS miatt (is_active)
-- azonnal nem fér hozzá. Az app a letiltott host újabb belépését elutasítja.
--
-- Az app így hívja: supabase.rpc('admin_set_host_active', { host_id, active })
-- Hibakódok: forbidden, host_not_found
-- -----------------------------------------------------------------------------
create function public.admin_set_host_active(host_id uuid, active boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();

  update public.profiles
  set is_active = active
  where id = host_id
    and role = 'host';

  if not found then
    raise exception 'host_not_found' using errcode = 'P0001';
  end if;

  if not active then
    delete from auth.sessions where user_id = host_id;
  end if;
end;
$$;

comment on function public.admin_set_host_active(uuid, boolean) is
  'Admin dashboard: host letiltása (kijelentkeztetéssel) vagy újraaktiválása (csak admin, 2FA-val)';


-- -----------------------------------------------------------------------------
-- Egy host 2FA-jának visszaállítása (pl. elvesztette a telefonját).
--
-- Töröljük a hitelesítő appjait (2FA-faktorait) és a munkameneteit: minden
-- eszközén kijelentkezik, és a következő belépéskor új hitelesítő appot állít
-- be. A faktor törlése magában nem elég: a régi telefon munkamenete 2FA-s
-- (aal2) maradna.
--
-- A naplóba kézzel írunk egy bejegyzést (az auth sémán nincs naplózó trigger):
-- „2FA beállítva: igen → nem”, a host nevével és az admin módosítóként.
--
-- Az app így hívja: supabase.rpc('admin_reset_host_two_factor', { host_id })
-- Hibakódok: forbidden, host_not_found, two_factor_not_enabled
-- -----------------------------------------------------------------------------
create function public.admin_reset_host_two_factor(host_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
begin
  perform private.require_admin();

  select p.display_name::text into v_name
  from public.profiles p
  where p.id = host_id
    and p.role = 'host';

  if not found then
    raise exception 'host_not_found' using errcode = 'P0001';
  end if;

  if not exists (
    select 1 from auth.mfa_factors f where f.user_id = host_id and f.status = 'verified'
  ) then
    raise exception 'two_factor_not_enabled' using errcode = 'P0001';
  end if;

  delete from auth.mfa_factors where user_id = host_id;
  delete from auth.sessions where user_id = host_id;

  insert into public.audit_log (actor_id, table_name, record_id, action, old_data, new_data)
  values (
    (select auth.uid()),
    'mfa_factors',
    host_id::text,
    'UPDATE',
    jsonb_build_object('display_name', v_name, 'two_factor', true),
    jsonb_build_object('display_name', v_name, 'two_factor', false)
  );
end;
$$;

comment on function public.admin_reset_host_two_factor(uuid) is
  'Admin dashboard: egy host 2FA-jának visszaállítása, kijelentkeztetéssel (csak admin, 2FA-val)';


-- -----------------------------------------------------------------------------
-- Jogosultságok: csak bejelentkezett felhasználó hívhatja (a függvény maga
-- ellenőrzi, hogy admin-e). A bejelentkezés nélküli "anon" nem. A segédfüggvényt
-- csak ezek a függvények hívják, az app nem.
-- -----------------------------------------------------------------------------
revoke execute on function public.admin_hosts() from public, anon;
revoke execute on function public.admin_check_new_host(text, text) from public, anon;
revoke execute on function public.admin_make_host(uuid, text) from public, anon;
revoke execute on function public.admin_set_host_active(uuid, boolean) from public, anon;
revoke execute on function public.admin_reset_host_two_factor(uuid) from public, anon;

grant execute on function public.admin_hosts() to authenticated;
grant execute on function public.admin_check_new_host(text, text) to authenticated;
grant execute on function public.admin_make_host(uuid, text) to authenticated;
grant execute on function public.admin_set_host_active(uuid, boolean) to authenticated;
grant execute on function public.admin_reset_host_two_factor(uuid) to authenticated;
