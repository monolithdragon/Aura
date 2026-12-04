-- =============================================================================
-- Alkalmazás-beállítások és admin-napló
-- =============================================================================
begin;

select plan(15);

-- -----------------------------------------------------------------------------
-- Előkészítés
-- -----------------------------------------------------------------------------

-- Ha a helyi adatbázisban már van admin, ideiglenesen hosttá tesszük (a rollback visszaállítja)
update public.profiles set role = 'host' where role = 'admin';

insert into auth.users (id, is_anonymous) values
  ('00000000-0000-0000-0000-000000000001', true),  -- Anna (anonim)
  ('00000000-0000-0000-0000-000000000005', false); -- Ádám (admin)

update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-000000000005';

select is(
  (select count(*)::int from public.app_settings),
  1,
  'Pontosan egy beállítássor van'
);

select throws_ok(
  $$ insert into public.app_settings (id) values (false) $$,
  '23514',
  'new row for relation "app_settings" violates check constraint "app_settings_single_row"',
  'Második beállítássor nem hozható létre'
);

select results_eq(
  $$
    select actor_id, old_data ->> 'role', new_data ->> 'role'
    from public.audit_log
    where table_name = 'profiles'
      and record_id = '00000000-0000-0000-0000-000000000005'
  $$,
  $$ values (null::uuid, 'anonymous', 'admin') $$,
  'Az admin kinevezése bekerül a naplóba (az SQL-szerkesztőből: szereplő nélkül)'
);

-- -----------------------------------------------------------------------------
-- Anna (anonim) szemével
-- -----------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal1"}';

select is(
  (select maintenance_mode from public.app_settings),
  false,
  'Bárki olvashatja a beállításokat'
);

select is_empty(
  $$ update public.app_settings set maintenance_mode = true returning id $$,
  'Anonim nem módosíthatja a beállításokat'
);

select is_empty(
  $$ select id from public.audit_log $$,
  'Anonim nem látja a naplót'
);

select lives_ok(
  $$ select public.update_display_name('Csendes Bagoly') $$,
  'Anna nevet választ'
);

-- -----------------------------------------------------------------------------
-- Ádám (admin) 2FA nélkül (aal1)
-- -----------------------------------------------------------------------------
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000005","role":"authenticated","aal":"aal1"}';

select is_empty(
  $$ update public.app_settings set maintenance_mode = true returning id $$,
  'Az admin 2FA nélkül nem módosíthatja a beállításokat'
);

select is_empty(
  $$ select id from public.audit_log $$,
  'Az admin 2FA nélkül nem látja a naplót'
);

-- -----------------------------------------------------------------------------
-- Ádám (admin) 2FA-val (aal2)
-- -----------------------------------------------------------------------------
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000005","role":"authenticated","aal":"aal2"}';

select results_eq(
  $$ update public.app_settings set maintenance_mode = true returning maintenance_mode $$,
  $$ values (true) $$,
  'Az admin 2FA-val módosíthatja a beállításokat'
);

select results_eq(
  $$
    select actor_id, action, old_data ->> 'maintenance_mode', new_data ->> 'maintenance_mode'
    from public.audit_log
    where table_name = 'app_settings'
    order by id desc
    limit 1
  $$,
  $$ values ('00000000-0000-0000-0000-000000000005'::uuid, 'UPDATE', 'false', 'true') $$,
  'A módosítás bekerül a naplóba: ki, mit, régi és új érték'
);

select throws_ok(
  $$ update public.app_settings set id = false $$,
  '42501',
  'permission denied for table app_settings',
  'Csak a kifejezetten engedélyezett oszlopok módosíthatók'
);

select throws_ok(
  $$ delete from public.audit_log $$,
  '42501',
  'permission denied for table audit_log',
  'A naplóból az admin sem törölhet'
);

select throws_ok(
  $$ insert into public.audit_log (table_name, action) values ('app_settings', 'UPDATE') $$,
  '42501',
  'permission denied for table audit_log',
  'A naplóba kézzel senki nem írhat'
);

-- -----------------------------------------------------------------------------
-- Mi NEM kerül a naplóba?
-- -----------------------------------------------------------------------------
reset role;

select is_empty(
  $$
    select id from public.audit_log
    where table_name = 'profiles'
      and record_id = '00000000-0000-0000-0000-000000000001'
  $$,
  'A névválasztás nem kerül a naplóba (csak a szerepkör és a letiltás)'
);

select * from finish();

rollback;
