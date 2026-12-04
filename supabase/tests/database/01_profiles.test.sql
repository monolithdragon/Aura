-- =============================================================================
-- Profilok: automatikus létrehozás, egyetlen admin, ki kit láthat
-- =============================================================================
begin;

select plan(11);

-- -----------------------------------------------------------------------------
-- Előkészítés. Minden a teszt tranzakciójában történik: a végén a rollback
-- mindent visszaállít, a helyi adataidhoz nem nyúl.
-- -----------------------------------------------------------------------------

-- Ha a helyi adatbázisban már van admin (a 8. feladattól lesz), ideiglenesen hosttá
-- tesszük, különben a teszt adminja nem jöhetne létre az „egyetlen admin” szabály miatt.
update public.profiles set role = 'host' where role = 'admin';

-- Tesztfelhasználók. Az azonosítójuk 00000000-0000-0000-0000-… kezdetű: ilyet
-- valódi felhasználó soha nem kap, ezért a lekérdezésekben könnyű rájuk szűrni.
-- A profiljukat a trigger hozza létre, ugyanúgy, mint egy valódi belépésnél.
insert into auth.users (id, is_anonymous) values
  ('00000000-0000-0000-0000-000000000001', true),  -- Anna (anonim)
  ('00000000-0000-0000-0000-000000000002', true),  -- Béla (anonim)
  ('00000000-0000-0000-0000-000000000003', false), -- Hanna (host)
  ('00000000-0000-0000-0000-000000000004', false), -- Henrik (letiltott host)
  ('00000000-0000-0000-0000-000000000005', false); -- Ádám (admin)

select is(
  (
    select count(*)::int
    from public.profiles
    where id::text like '00000000-0000-0000-0000-%'
      and role = 'anonymous'
  ),
  5,
  'Minden új felhasználónak létrejön a profilja, anonim szerepkörrel'
);

-- Szerepkörök kiosztása (most még kézzel; a 9. feladattól az admin dashboard teszi)
update public.profiles set role = 'host'
where id in ('00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000004');

update public.profiles set is_active = false where id = '00000000-0000-0000-0000-000000000004';

update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-000000000005';

select throws_ok(
  $$ update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-000000000003' $$,
  '23505',
  'duplicate key value violates unique constraint "profiles_single_admin"',
  'Második admin nem hozható létre'
);

-- -----------------------------------------------------------------------------
-- Anna (anonim) szemével
-- -----------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal1"}';

select results_eq(
  $$
    select id from public.profiles
    where id::text like '00000000-0000-0000-0000-%' -- csak a tesztfelhasználók
    order by id
  $$,
  $$
    values
      ('00000000-0000-0000-0000-000000000001'::uuid),
      ('00000000-0000-0000-0000-000000000003'::uuid),
      ('00000000-0000-0000-0000-000000000005'::uuid)
  $$,
  'Az anonim önmagát és az aktív hostokat látja, más anonimot és letiltott hostot nem'
);

select throws_ok(
  $$ update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-000000000001' $$,
  '42501',
  'permission denied for table profiles',
  'Az anonim nem írhatja át a saját szerepkörét'
);

select throws_ok(
  $$ insert into public.profiles (id) values ('00000000-0000-0000-0000-000000000002') $$,
  '42501',
  'permission denied for table profiles',
  'Profilt az app nem hozhat létre'
);

select throws_ok(
  $$ delete from public.profiles where id = '00000000-0000-0000-0000-000000000001' $$,
  '42501',
  'permission denied for table profiles',
  'Profilt az app nem törölhet'
);

-- -----------------------------------------------------------------------------
-- Hanna (host) szemével
-- -----------------------------------------------------------------------------
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000003","role":"authenticated","aal":"aal1"}';

select results_eq(
  $$
    select id from public.profiles
    where id::text like '00000000-0000-0000-0000-%' -- csak a tesztfelhasználók
    order by id
  $$,
  $$
    values
      ('00000000-0000-0000-0000-000000000003'::uuid),
      ('00000000-0000-0000-0000-000000000005'::uuid)
  $$,
  'A host önmagát és a többi aktív hostot látja, az anonimokat (még) nem'
);

-- -----------------------------------------------------------------------------
-- Ádám (admin) szemével: előbb 2FA nélkül (aal1), aztán 2FA-val (aal2)
-- -----------------------------------------------------------------------------
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000005","role":"authenticated","aal":"aal1"}';

select results_eq(
  $$
    select id from public.profiles
    where id::text like '00000000-0000-0000-0000-%' -- csak a tesztfelhasználók
    order by id
  $$,
  $$
    values
      ('00000000-0000-0000-0000-000000000003'::uuid),
      ('00000000-0000-0000-0000-000000000005'::uuid)
  $$,
  'Az admin 2FA nélkül csak annyit lát, mint egy host'
);

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000005","role":"authenticated","aal":"aal2"}';

select results_eq(
  $$
    select id from public.profiles
    where id::text like '00000000-0000-0000-0000-%' -- csak a tesztfelhasználók
    order by id
  $$,
  $$
    values
      ('00000000-0000-0000-0000-000000000001'::uuid),
      ('00000000-0000-0000-0000-000000000002'::uuid),
      ('00000000-0000-0000-0000-000000000003'::uuid),
      ('00000000-0000-0000-0000-000000000004'::uuid),
      ('00000000-0000-0000-0000-000000000005'::uuid)
  $$,
  'Az admin 2FA-val minden profilt lát'
);

-- -----------------------------------------------------------------------------
-- Bejelentkezés nélkül (a Postgres "anon" szerepköre)
-- -----------------------------------------------------------------------------
set local role anon;

select throws_ok(
  $$ select * from public.profiles $$,
  '42501',
  'permission denied for table profiles',
  'Bejelentkezés nélkül a profilok nem olvashatók'
);

-- -----------------------------------------------------------------------------
-- Fiók törlése
-- -----------------------------------------------------------------------------
reset role;

delete from auth.users where id = '00000000-0000-0000-0000-000000000002';

select is_empty(
  $$ select id from public.profiles where id = '00000000-0000-0000-0000-000000000002' $$,
  'A fiók törlésével a profil is törlődik'
);

select * from finish();

rollback;
