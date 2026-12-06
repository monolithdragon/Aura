-- =============================================================================
-- Admin dashboard: az áttekintés és a napló függvényei
-- =============================================================================
begin;

select plan(11);

-- -----------------------------------------------------------------------------
-- Előkészítés
-- -----------------------------------------------------------------------------

-- A pontos számokhoz a teszt idejére csak a tesztfelhasználók profiljai maradnak.
-- A helyi adataid nem vesznek el: a végén a rollback mindent visszaállít.
delete from public.profiles where id::text not like '00000000-0000-0000-0000-%';

insert into auth.users (id, is_anonymous) values
  ('00000000-0000-0000-0000-000000000001', true),  -- Anna (anonim, névvel, új)
  ('00000000-0000-0000-0000-000000000002', true),  -- Béla (anonim, név nélkül, régi)
  ('00000000-0000-0000-0000-000000000003', false), -- Hanna (host)
  ('00000000-0000-0000-0000-000000000004', false), -- Henrik (letiltott host)
  ('00000000-0000-0000-0000-000000000005', false); -- Ádám (admin)

update public.profiles set display_name = 'Csendes Bagoly'
where id = '00000000-0000-0000-0000-000000000001';

update public.profiles set created_at = now() - interval '10 days'
where id = '00000000-0000-0000-0000-000000000002';

update public.profiles set role = 'host', display_name = 'Hanna'
where id = '00000000-0000-0000-0000-000000000003';

update public.profiles set role = 'host', is_active = false
where id = '00000000-0000-0000-0000-000000000004';

update public.profiles set role = 'admin', display_name = 'Teszt Admin'
where id = '00000000-0000-0000-0000-000000000005';

-- -----------------------------------------------------------------------------
-- Áttekintés
-- -----------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000005","role":"authenticated","aal":"aal2"}';

select results_eq(
  $$ select * from public.admin_overview() $$,
  -- aktív host, letiltott host, anonim, ebből névvel, ebből az elmúlt 7 napban
  $$ values (1, 1, 2, 1, 1) $$,
  'Az admin 2FA-val megkapja az összesített számokat'
);

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000005","role":"authenticated","aal":"aal1"}';

select throws_ok(
  $$ select * from public.admin_overview() $$,
  '42501',
  'forbidden',
  'Az admin 2FA nélkül nem kapja meg'
);

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000003","role":"authenticated","aal":"aal2"}';

select throws_ok(
  $$ select * from public.admin_overview() $$,
  '42501',
  'forbidden',
  'A host (2FA-val sem) nem kapja meg'
);

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal1"}';

select throws_ok(
  $$ select * from public.admin_overview() $$,
  '42501',
  'forbidden',
  'Az anonim felhasználó nem kapja meg'
);

-- -----------------------------------------------------------------------------
-- Napló
-- -----------------------------------------------------------------------------

-- Ádám (admin, 2FA-val) bekapcsolja a karbantartási módot: ez bekerül a naplóba
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000005","role":"authenticated","aal":"aal2"}';
update public.app_settings set maintenance_mode = true;

select results_eq(
  $$
    select table_name, actor_id, actor_name,
           old_data ->> 'maintenance_mode', new_data ->> 'maintenance_mode'
    from public.admin_audit_log(page_size => 1)
  $$,
  $$ values ('app_settings', '00000000-0000-0000-0000-000000000005'::uuid, 'Teszt Admin', 'false', 'true') $$,
  'A legújabb bejegyzés van elöl, a módosító nevével'
);

select results_eq(
  $$
    select actor_id, actor_name, new_data ->> 'role'
    from public.admin_audit_log(page_size => 100)
    where record_id = '00000000-0000-0000-0000-000000000003'
  $$,
  $$ values (null::uuid, null::text, 'host') $$,
  'Az SQL-ből (pl. a Studióból) történt módosításnak nincs módosítója'
);

select results_eq(
  $$
    select id
    from public.admin_audit_log(before_id => (select max(id) from public.audit_log), page_size => 2)
  $$,
  $$ select id from public.audit_log order by id desc offset 1 limit 2 $$,
  'A következő oldal a kurzor (before_id) előtti bejegyzésekkel folytatódik'
);

select is(
  (select count(*)::int from public.admin_audit_log(page_size => 0)),
  1,
  'Egy oldal legalább 1 bejegyzés'
);

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000003","role":"authenticated","aal":"aal2"}';

select throws_ok(
  $$ select * from public.admin_audit_log() $$,
  '42501',
  'forbidden',
  'A host nem olvashatja a naplót'
);

-- -----------------------------------------------------------------------------
-- A letiltott admin már nem admin
-- -----------------------------------------------------------------------------
reset role;
update public.profiles set is_active = false where id = '00000000-0000-0000-0000-000000000005';

set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000005","role":"authenticated","aal":"aal2"}';

select throws_ok(
  $$ select * from public.admin_overview() $$,
  '42501',
  'forbidden',
  'A letiltott admin (2FA-val sem) nem kapja meg'
);

-- -----------------------------------------------------------------------------
-- Egy oldal legfeljebb 100 bejegyzés (ehhez 120 próbabejegyzés kell)
-- -----------------------------------------------------------------------------
reset role;
update public.profiles set is_active = true where id = '00000000-0000-0000-0000-000000000005';
insert into public.audit_log (table_name, action)
select 'teszt', 'UPDATE' from generate_series(1, 120);

set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000005","role":"authenticated","aal":"aal2"}';

select is(
  (select count(*)::int from public.admin_audit_log(page_size => 1000)),
  100,
  'Egy oldal legfeljebb 100 bejegyzés, akkor is, ha többet kérnek'
);

select * from finish();

rollback;
