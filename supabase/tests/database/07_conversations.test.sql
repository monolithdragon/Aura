-- =============================================================================
-- Hostlista és beszélgetések: ki indíthat beszélgetést, ki mit lát, bemutatkozás
-- =============================================================================
begin;

select plan(36);

-- -----------------------------------------------------------------------------
-- Előkészítés
-- -----------------------------------------------------------------------------

-- A teszt idejére csak a tesztfelhasználók profiljai maradnak (a helyi admin
-- miatt sem lehetne másik admin). A végén a rollback mindent visszaállít.
delete from public.profiles where id::text not like '00000000-0000-0000-0000-%';

insert into auth.users (id, email, is_anonymous) values
  ('00000000-0000-0000-0000-000000000001', null, true),                -- Anna (anonim)
  ('00000000-0000-0000-0000-000000000002', null, true),                -- Bence (anonim)
  ('00000000-0000-0000-0000-000000000003', 'hanna@teszt.aura', false), -- Hanna (host)
  ('00000000-0000-0000-0000-000000000004', 'henrik@teszt.aura', false),-- Henrik (letiltott host)
  ('00000000-0000-0000-0000-000000000005', 'adam@teszt.aura', false),  -- Ádám (admin)
  ('00000000-0000-0000-0000-000000000006', null, true);                -- Cili (anonim, még név nélkül)

update public.profiles set display_name = 'Anna'
where id = '00000000-0000-0000-0000-000000000001';

update public.profiles set display_name = 'Bence'
where id = '00000000-0000-0000-0000-000000000002';

update public.profiles set role = 'host', display_name = 'Hanna'
where id = '00000000-0000-0000-0000-000000000003';

update public.profiles set role = 'host', display_name = 'Henrik', is_active = false
where id = '00000000-0000-0000-0000-000000000004';

update public.profiles set role = 'admin', display_name = 'Teszt Admin'
where id = '00000000-0000-0000-0000-000000000005';

-- Anna még akkor kezdett beszélgetni Henrikkel, amikor Henrik aktív volt
insert into public.conversations (id, type, host_id, anonymous_id) values
  ('00000000-0000-0000-0000-0000000000c4', 'direct',
   '00000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000001');

insert into public.conversation_members (conversation_id, user_id) values
  ('00000000-0000-0000-0000-0000000000c4', '00000000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-0000000000c4', '00000000-0000-0000-0000-000000000004');

set local role authenticated;

-- -----------------------------------------------------------------------------
-- Anna (anonim) beszélgetést indít
-- -----------------------------------------------------------------------------
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal1"}';

select lives_ok(
  $$ select public.start_direct_conversation('00000000-0000-0000-0000-000000000003') $$,
  'Az anonim felhasználó beszélgetést indíthat egy aktív hosttal'
);

select is(
  public.start_direct_conversation('00000000-0000-0000-0000-000000000003'),
  (select id from public.conversations where host_id = '00000000-0000-0000-0000-000000000003'),
  'Másodszorra ugyanazt a beszélgetést kapja vissza (nem jön létre új)'
);

select lives_ok(
  $$ select public.start_direct_conversation('00000000-0000-0000-0000-000000000005') $$,
  'Az adminnal is indíthat beszélgetést (ő is host)'
);

select throws_ok(
  $$ select public.start_direct_conversation('00000000-0000-0000-0000-000000000004') $$,
  'P0001', 'host_not_found',
  'Letiltott hosttal nem indíthat új beszélgetést'
);

select throws_ok(
  $$ select public.start_direct_conversation('00000000-0000-0000-0000-000000000002') $$,
  'P0001', 'host_not_found',
  'Másik anonim felhasználóval nem indíthat beszélgetést'
);

select throws_ok(
  $$ select public.start_direct_conversation('00000000-0000-0000-0000-000000000099') $$,
  'P0001', 'host_not_found',
  'Nem létező hosttal sem'
);

select results_eq(
  $$ select host_id, type::text from public.conversations order by host_id $$,
  $$ values
       ('00000000-0000-0000-0000-000000000003'::uuid, 'direct'),
       ('00000000-0000-0000-0000-000000000004'::uuid, 'direct'),
       ('00000000-0000-0000-0000-000000000005'::uuid, 'direct') $$,
  'Anna a saját beszélgetéseit látja (a letiltott hostjával valót is), hostonként egyet'
);

select results_eq(
  $$ select count(*)::int, count(*) filter (where user_id = '00000000-0000-0000-0000-000000000001')::int
     from public.conversation_members $$,
  $$ values (3, 3) $$,
  'A tagságok közül csak a sajátjait látja'
);

select throws_ok(
  $$ insert into public.conversations (host_id, anonymous_id)
     values ('00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000001') $$,
  '42501', 'permission denied for table conversations',
  'Beszélgetést csak a függvénnyel lehet létrehozni, közvetlenül nem'
);

select results_eq(
  $$ select display_name::text from public.profiles where id = '00000000-0000-0000-0000-000000000004' $$,
  $$ values ('Henrik') $$,
  'A letiltott hostja profilját is látja (a beszélgetésükben a nevét)'
);

-- -----------------------------------------------------------------------------
-- Bence (anonim) is ír Hannának
-- -----------------------------------------------------------------------------
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal1"}';

select lives_ok(
  $$ select public.start_direct_conversation('00000000-0000-0000-0000-000000000003') $$,
  'Egy másik anonim felhasználó is indíthat beszélgetést ugyanazzal a hosttal'
);

select results_eq(
  $$ select host_id, anonymous_id from public.conversations $$,
  $$ values ('00000000-0000-0000-0000-000000000003'::uuid, '00000000-0000-0000-0000-000000000002'::uuid) $$,
  'Bence csak a saját beszélgetését látja, Annáét nem'
);

select is_empty(
  $$ select id from public.profiles where id = '00000000-0000-0000-0000-000000000001' $$,
  'Bence nem látja Anna profilját (az anonimok nem látják egymást)'
);

-- -----------------------------------------------------------------------------
-- Cili még nem választott nevet
-- -----------------------------------------------------------------------------
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000006","role":"authenticated","aal":"aal1"}';

select throws_ok(
  $$ select public.start_direct_conversation('00000000-0000-0000-0000-000000000003') $$,
  '42501', 'forbidden',
  'Név nélkül nem indíthat beszélgetést'
);

-- -----------------------------------------------------------------------------
-- Hanna (host) szemével
-- -----------------------------------------------------------------------------
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000003","role":"authenticated","aal":"aal2"}';

select throws_ok(
  $$ select public.start_direct_conversation('00000000-0000-0000-0000-000000000005') $$,
  '42501', 'forbidden',
  'Munkatárs nem indíthat beszélgetést (csak a meglévőkben válaszol)'
);

select results_eq(
  $$ select anonymous_id from public.conversations order by anonymous_id $$,
  $$ values
       ('00000000-0000-0000-0000-000000000001'::uuid),
       ('00000000-0000-0000-0000-000000000002'::uuid) $$,
  'A host 2FA-val a vele indított beszélgetéseket látja'
);

select results_eq(
  $$ select id from public.profiles where role = 'anonymous' order by id $$,
  $$ values
       ('00000000-0000-0000-0000-000000000001'::uuid),
       ('00000000-0000-0000-0000-000000000002'::uuid) $$,
  'A host 2FA-val látja azokat, akik neki írtak, más anonimot nem'
);

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000003","role":"authenticated","aal":"aal1"}';

select is_empty(
  $$ select id from public.conversations $$,
  'A host 2FA nélkül egyetlen beszélgetést sem lát'
);

select is_empty(
  $$ select id from public.profiles where role = 'anonymous' $$,
  'A host 2FA nélkül egyetlen anonim profilt sem lát'
);

-- -----------------------------------------------------------------------------
-- Henrik (letiltott host) és Ádám (admin) szemével
-- -----------------------------------------------------------------------------
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000004","role":"authenticated","aal":"aal2"}';

select is_empty(
  $$ select id from public.conversations $$,
  'A letiltott host 2FA-val sem lát beszélgetést (a sajátját sem)'
);

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000005","role":"authenticated","aal":"aal2"}';

select results_eq(
  $$ select host_id, anonymous_id from public.conversations $$,
  $$ values ('00000000-0000-0000-0000-000000000005'::uuid, '00000000-0000-0000-0000-000000000001'::uuid) $$,
  'Az admin 2FA-val is csak a saját beszélgetését látja, a hostokéit nem'
);

-- -----------------------------------------------------------------------------
-- Letiltott anonim felhasználó, és bejelentkezés nélkül
-- -----------------------------------------------------------------------------
reset role;
update public.profiles set is_active = false where id = '00000000-0000-0000-0000-000000000002';
set local role authenticated;

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal1"}';

select throws_ok(
  $$ select public.start_direct_conversation('00000000-0000-0000-0000-000000000005') $$,
  '42501', 'forbidden',
  'A letiltott anonim felhasználó nem indíthat beszélgetést'
);

select is_empty(
  $$ select id from public.conversations $$,
  'A letiltott anonim felhasználó a saját beszélgetését sem látja'
);

set local request.jwt.claims to '{"role":"authenticated"}';

select throws_ok(
  $$ select public.start_direct_conversation('00000000-0000-0000-0000-000000000003') $$,
  '42501', 'not_authenticated',
  'Felhasználó nélkül nem indítható beszélgetés'
);

set local role anon;

select throws_ok(
  $$ select * from public.conversations $$,
  '42501', 'permission denied for table conversations',
  'Bejelentkezés nélkül a beszélgetések nem olvashatók'
);

-- -----------------------------------------------------------------------------
-- Bemutatkozás
-- -----------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000003","role":"authenticated","aal":"aal2"}';

select is(
  public.update_bio(E'  Szia! Hanna vagyok.\nSzívesen meghallgatlak.  '),
  E'Szia! Hanna vagyok.\nSzívesen meghallgatlak.',
  'A host 2FA-val beállíthatja a bemutatkozását (a szélein a szóközök nélkül)'
);

select throws_ok(
  $$ select public.update_bio(repeat('a', 301)) $$,
  '22023', 'bio_too_long',
  '300 karakternél hosszabb nem lehet'
);

select is(
  char_length(public.update_bio(repeat('ő', 300))),
  300,
  'Pontosan 300 karakter (ékezetes betűkkel is) még belefér'
);

select is(
  public.update_bio('   '),
  null::text,
  'Üres szöveggel törölhető'
);

select lives_ok(
  $$ select public.update_bio('Szia! Hanna vagyok.') $$,
  'Újra beállítja'
);

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal1"}';

select results_eq(
  $$ select bio from public.profiles where id = '00000000-0000-0000-0000-000000000003' $$,
  $$ values ('Szia! Hanna vagyok.') $$,
  'Az anonim felhasználó látja a host bemutatkozását'
);

select throws_ok(
  $$ select public.update_bio('Én is írnék magamról') $$,
  '42501', 'forbidden',
  'Az anonim felhasználónak nincs bemutatkozása'
);

select throws_ok(
  $$ update public.profiles set bio = 'Közvetlenül' where id = '00000000-0000-0000-0000-000000000001' $$,
  '42501', 'permission denied for table profiles',
  'A bemutatkozás közvetlenül nem írható, csak a függvénnyel'
);

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000003","role":"authenticated","aal":"aal1"}';

select throws_ok(
  $$ select public.update_bio('2FA nélkül') $$,
  '42501', 'forbidden',
  'A host 2FA nélkül nem módosíthatja'
);

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000004","role":"authenticated","aal":"aal2"}';

select throws_ok(
  $$ select public.update_bio('Letiltva') $$,
  '42501', 'forbidden',
  'A letiltott host nem módosíthatja'
);

-- -----------------------------------------------------------------------------
-- Fiók törlése
-- -----------------------------------------------------------------------------
reset role;

delete from auth.users where id = '00000000-0000-0000-0000-000000000001';

select is_empty(
  $$ select id from public.conversations where anonymous_id = '00000000-0000-0000-0000-000000000001' $$,
  'A fiók törlésével a beszélgetései is törlődnek'
);

select * from finish();

rollback;
