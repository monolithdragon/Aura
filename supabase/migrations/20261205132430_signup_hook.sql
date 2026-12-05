-- =============================================================================
-- Csak anonim fiók jöhet létre magától (8. feladat)
--
-- A nyilvános kulccsal bárki hívhatná a Supabase regisztrációját (e-mail +
-- jelszó). Az így nyitott fiók jogot nem kapna (a szerepköre anonymous), de
-- megkerülné az anonim belépés óránkénti korlátját. A regisztrációt kikapcsolni
-- nem lehet, mert az az anonim belépést is letiltaná.
--
-- Ezért ez a függvény ("Before User Created" Auth hook) minden új fiók előtt
-- lefut, és csak az anonimot engedi át. A staff fiókot az admin hozza létre
-- (Studio / Dashboard: "Create new user"); arra a hook nem fut le.
--
-- ⚠️ Ha ez a függvény hibára fut, senki nem tud anonim fiókot nyitni. Ezért
-- szándékosan egyszerű, és teszt is ellenőrzi (04_signup_hook.test.sql).
-- =============================================================================

create function public.hook_before_user_created(event jsonb)
returns jsonb
language sql
set search_path = ''
as $$
  select case
    -- anonim fiók: mehet (üres válasz = engedélyezve)
    when coalesce((event -> 'user' ->> 'is_anonymous')::boolean, false) then '{}'::jsonb
    -- minden más: elutasítva (az app ezt a gépi kódot kapja: signup_not_allowed)
    else jsonb_build_object(
      'error', jsonb_build_object('http_code', 403, 'message', 'signup_not_allowed')
    )
  end;
$$;

comment on function public.hook_before_user_created(jsonb) is
  'Auth hook: magától csak anonim fiók jöhet létre (a staffot az admin hozza létre)';

-- Csak a Supabase Auth szolgáltatás (supabase_auth_admin) futtathatja, az app nem
grant usage on schema public to supabase_auth_admin;
grant execute on function public.hook_before_user_created(jsonb) to supabase_auth_admin;
revoke execute on function public.hook_before_user_created(jsonb)
  from public, anon, authenticated, service_role;
