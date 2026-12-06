-- =============================================================================
-- Admin dashboard: a hostok kezelése
-- =============================================================================
begin;

select plan(32);

-- -----------------------------------------------------------------------------
-- Előkészítés
-- -----------------------------------------------------------------------------

-- A teszt idejére csak a tesztfelhasználók profiljai maradnak (a helyi admin
-- miatt sem lehetne másik admin). A végén a rollback mindent visszaállít.
delete from public.profiles where id::text not like '00000000-0000-0000-0000-%';

insert into auth.users (id, email, is_anonymous) values
  ('00000000-0000-0000-0000-000000000001', null, true),                  -- Anna (anonim)
  ('00000000-0000-0000-0000-000000000003', 'hanna@teszt.aura', false),   -- Hanna (host, 2FA-val)
  ('00000000-0000-0000-0000-000000000004', 'henrik@teszt.aura', false),  -- Henrik (letiltott host)
  ('00000000-0000-0000-0000-000000000005', 'adam@teszt.aura', false),    -- Ádám (admin)
  ('00000000-0000-0000-0000-000000000006', 'uj.host@teszt.aura', false), -- most létrehozott fiók
  ('00000000-0000-0000-0000-000000000007', 'masik@teszt.aura', false);   -- még egy új fiók

update public.profiles set display_name = 'Anna'
where id = '00000000-0000-0000-0000-000000000001';

update public.profiles set role = 'host', display_name = 'Hanna'
where id = '00000000-0000-0000-0000-000000000003';

update public.profiles set role = 'host', display_name = 'Henrik', is_active = false
where id = '00000000-0000-0000-0000-000000000004';

update public.profiles set role = 'admin', display_name = 'Teszt Admin'
where id = '00000000-0000-0000-0000-000000000005';

-- Hannának igazolt hitelesítő appja van, Henriknek csak egy félbehagyott beállítása
insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, created_at, updated_at)
values
  (gen_random_uuid(), '00000000-0000-0000-0000-000000000003', 'Aura', 'totp', 'verified', now(), now()),
  (gen_random_uuid(), '00000000-0000-0000-0000-000000000004', 'Aura', 'totp', 'unverified', now(), now());

-- Hanna két telefonon is be van jelentkezve
insert into auth.sessions (id, user_id) values
  (gen_random_uuid(), '00000000-0000-0000-0000-000000000003'),
  (gen_random_uuid(), '00000000-0000-0000-0000-000000000003');

set local role authenticated;

-- -----------------------------------------------------------------------------
-- A hostok listája
-- -----------------------------------------------------------------------------
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000005","role":"authenticated","aal":"aal2"}';

select results_eq(
  $$ select id, email, display_name, is_active, two_factor_enabled from public.admin_hosts() $$,
  $$ values
       ('00000000-0000-0000-0000-000000000003'::uuid, 'hanna@teszt.aura', 'Hanna', true, true),
       ('00000000-0000-0000-0000-000000000004'::uuid, 'henrik@teszt.aura', 'Henrik', false, false) $$,
  'Az admin 2FA-val megkapja a hostokat: az aktívak elöl, e-mail-címmel és 2FA-állapottal'
);

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000005","role":"authenticated","aal":"aal1"}';

select throws_ok(
  $$ select * from public.admin_hosts() $$,
  '42501', 'forbidden',
  'Az admin 2FA nélkül nem kapja meg a listát'
);

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000003","role":"authenticated","aal":"aal2"}';

select throws_ok(
  $$ select * from public.admin_hosts() $$,
  '42501', 'forbidden',
  'A host (2FA-val sem) nem kapja meg a listát'
);

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal1"}';

select throws_ok(
  $$ select * from public.admin_hosts() $$,
  '42501', 'forbidden',
  'Az anonim felhasználó nem kapja meg a listát'
);

-- -----------------------------------------------------------------------------
-- Új host, 1. lépés: ellenőrzés
-- -----------------------------------------------------------------------------
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000005","role":"authenticated","aal":"aal2"}';

select lives_ok(
  $$ select public.admin_check_new_host('hajnal@teszt.aura', 'Hajnal') $$,
  'Szabad e-mail-cím és név: nincs hiba'
);

select throws_ok(
  $$ select public.admin_check_new_host(' HANNA@teszt.aura ', 'Valaki Más') $$,
  '23505', 'email_taken',
  'A már használt e-mail-cím foglalt (kis- és nagybetűtől függetlenül)'
);

select throws_ok(
  $$ select public.admin_check_new_host('hajnal@teszt.aura', 'Admin') $$,
  '22023', 'display_name_reserved',
  'Foglalt név nem lehet'
);

select throws_ok(
  $$ select public.admin_check_new_host('hajnal@teszt.aura', 'hanna') $$,
  '23505', 'display_name_taken',
  'Más által használt név nem lehet (kis- és nagybetűtől függetlenül)'
);

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000003","role":"authenticated","aal":"aal2"}';

select throws_ok(
  $$ select public.admin_check_new_host('hajnal@teszt.aura', 'Hajnal') $$,
  '42501', 'forbidden',
  'A host nem hozhat létre hostot'
);

-- -----------------------------------------------------------------------------
-- Új host, 2. lépés: a frissen létrehozott fiókból host lesz
-- -----------------------------------------------------------------------------
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000005","role":"authenticated","aal":"aal2"}';

select lives_ok(
  $$ select public.admin_make_host('00000000-0000-0000-0000-000000000006', '  Hajnal ') $$,
  'Az admin hosttá teszi a frissen létrehozott fiókot'
);

select results_eq(
  $$ select role::text, display_name::text from public.profiles where id = '00000000-0000-0000-0000-000000000006' $$,
  $$ values ('host', 'Hajnal') $$,
  'Az új host szerepköre host, a neve a megadott (a szélein a szóközök nélkül)'
);

select results_eq(
  $$
    select actor_id, old_data ->> 'role', new_data ->> 'role', new_data ->> 'display_name'
    from public.audit_log
    where record_id = '00000000-0000-0000-0000-000000000006'
    order by id desc
    limit 1
  $$,
  $$ values ('00000000-0000-0000-0000-000000000005'::uuid, 'anonymous', 'host', 'Hajnal') $$,
  'A kinevezés a naplóba kerül, módosítóként az adminnal'
);

select throws_ok(
  $$ select public.admin_make_host('00000000-0000-0000-0000-000000000003', 'Valaki Más') $$,
  'P0001', 'account_not_found',
  'Már meglévő hostra nem hat'
);

select throws_ok(
  $$ select public.admin_make_host('00000000-0000-0000-0000-000000000001', 'Valaki Más') $$,
  'P0001', 'account_not_found',
  'Anonim felhasználót nem lehet vele hosttá tenni'
);

select throws_ok(
  $$ select public.admin_make_host('00000000-0000-0000-0000-000000000007', 'HANNA') $$,
  '23505', 'display_name_taken',
  'Más által használt névvel nem lesz host'
);

select throws_ok(
  $$ select public.admin_make_host('00000000-0000-0000-0000-000000000007', 'Aura') $$,
  '22023', 'display_name_reserved',
  'Foglalt névvel nem lesz host'
);

select throws_ok(
  $$ select public.admin_make_host('00000000-0000-0000-0000-000000000007', 'a') $$,
  '22023', 'display_name_invalid',
  'Rossz formátumú névvel nem lesz host'
);

select throws_ok(
  $$ select public.admin_make_host('00000000-0000-0000-0000-000000000007', null) $$,
  '22023', 'display_name_invalid',
  'Név nélkül nem lesz host'
);

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000003","role":"authenticated","aal":"aal2"}';

select throws_ok(
  $$ select public.admin_make_host('00000000-0000-0000-0000-000000000007', 'Valaki Más') $$,
  '42501', 'forbidden',
  'A host nem tehet hosttá senkit'
);

-- -----------------------------------------------------------------------------
-- Letiltás és újraaktiválás
-- -----------------------------------------------------------------------------
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000005","role":"authenticated","aal":"aal2"}';

select public.admin_set_host_active('00000000-0000-0000-0000-000000000003', false);

reset role;

select results_eq(
  $$
    select
      (select is_active from public.profiles where id = '00000000-0000-0000-0000-000000000003'),
      (select count(*)::int from auth.sessions where user_id = '00000000-0000-0000-0000-000000000003')
  $$,
  $$ values (false, 0) $$,
  'A letiltott host minden eszközén kijelentkezik'
);

select results_eq(
  $$
    select actor_id, old_data ->> 'is_active', new_data ->> 'is_active'
    from public.audit_log
    where record_id = '00000000-0000-0000-0000-000000000003'
    order by id desc
    limit 1
  $$,
  $$ values ('00000000-0000-0000-0000-000000000005'::uuid, 'true', 'false') $$,
  'A letiltás a naplóba kerül, módosítóként az adminnal'
);

set local role authenticated;

select public.admin_set_host_active('00000000-0000-0000-0000-000000000003', true);

select is(
  (select is_active from public.profiles where id = '00000000-0000-0000-0000-000000000003'),
  true,
  'Az újraaktivált host újra aktív'
);

select throws_ok(
  $$ select public.admin_set_host_active('00000000-0000-0000-0000-000000000005', false) $$,
  'P0001', 'host_not_found',
  'Az admin saját magát nem tilthatja le'
);

select throws_ok(
  $$ select public.admin_set_host_active('00000000-0000-0000-0000-000000000001', false) $$,
  'P0001', 'host_not_found',
  'Anonim felhasználóra nem hat'
);

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000003","role":"authenticated","aal":"aal2"}';

select throws_ok(
  $$ select public.admin_set_host_active('00000000-0000-0000-0000-000000000004', true) $$,
  '42501', 'forbidden',
  'A host nem aktiválhat (és nem tilthat le) senkit'
);

-- -----------------------------------------------------------------------------
-- A 2FA visszaállítása
-- -----------------------------------------------------------------------------
reset role;

-- Hanna közben újra belépett egy telefonon
insert into auth.sessions (id, user_id)
values (gen_random_uuid(), '00000000-0000-0000-0000-000000000003');

set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000005","role":"authenticated","aal":"aal1"}';

select throws_ok(
  $$ select public.admin_reset_host_two_factor('00000000-0000-0000-0000-000000000003') $$,
  '42501', 'forbidden',
  'Az admin 2FA nélkül nem állíthatja vissza'
);

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000005","role":"authenticated","aal":"aal2"}';

select public.admin_reset_host_two_factor('00000000-0000-0000-0000-000000000003');

reset role;

select results_eq(
  $$
    select
      (select count(*)::int from auth.mfa_factors where user_id = '00000000-0000-0000-0000-000000000003'),
      (select count(*)::int from auth.sessions where user_id = '00000000-0000-0000-0000-000000000003')
  $$,
  $$ values (0, 0) $$,
  'A host hitelesítő appja törlődik, és minden eszközén kijelentkezik'
);

select results_eq(
  $$
    select table_name, actor_id, old_data ->> 'two_factor', new_data ->> 'two_factor', new_data ->> 'display_name'
    from public.audit_log
    order by id desc
    limit 1
  $$,
  $$ values ('mfa_factors', '00000000-0000-0000-0000-000000000005'::uuid, 'true', 'false', 'Hanna') $$,
  'A visszaállítás a naplóba kerül, a host nevével és módosítóként az adminnal'
);

select is(
  (select count(*)::int from auth.mfa_factors where user_id = '00000000-0000-0000-0000-000000000004'),
  1,
  'Más host 2FA-ja nem változik'
);

set local role authenticated;

select throws_ok(
  $$ select public.admin_reset_host_two_factor('00000000-0000-0000-0000-000000000003') $$,
  'P0001', 'two_factor_not_enabled',
  'Ha nincs beállított 2FA, nincs mit visszaállítani'
);

select throws_ok(
  $$ select public.admin_reset_host_two_factor('00000000-0000-0000-0000-000000000005') $$,
  'P0001', 'host_not_found',
  'Az admin saját 2FA-ját nem állíthatja vissza (csak hostét)'
);

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000003","role":"authenticated","aal":"aal2"}';

select throws_ok(
  $$ select public.admin_reset_host_two_factor('00000000-0000-0000-0000-000000000004') $$,
  '42501', 'forbidden',
  'A host nem állíthatja vissza más 2FA-ját'
);

select * from finish();

rollback;
