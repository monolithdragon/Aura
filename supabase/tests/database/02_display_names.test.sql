-- =============================================================================
-- Felhasználónevek: formátum, foglalt nevek, egyediség (update_display_name)
-- =============================================================================
begin;

select plan(20);

-- Tesztfelhasználók (a profiljukat a trigger hozza létre)
insert into auth.users (id, is_anonymous) values
  ('00000000-0000-0000-0000-000000000001', true),  -- Anna
  ('00000000-0000-0000-0000-000000000002', true);  -- Béla

-- -----------------------------------------------------------------------------
-- Anna nevet választ
-- -----------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal1"}';

select is(
  public.update_display_name('  Csendes Bagoly  '),
  'Csendes Bagoly',
  'A név elejéről és végéről a szóközök lekerülnek'
);

select is(
  (select display_name::text from public.profiles where id = '00000000-0000-0000-0000-000000000001'),
  'Csendes Bagoly',
  'A név bekerül a profilba'
);

-- -----------------------------------------------------------------------------
-- Béla próbálkozásai
-- -----------------------------------------------------------------------------
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000002","role":"authenticated","aal":"aal1"}';

select throws_ok(
  $$ select public.update_display_name('csendes BAGOLY') $$,
  '23505',
  'display_name_taken',
  'Foglalt név kis- és nagybetűtől függetlenül nem választható'
);

select lives_ok(
  $$ select public.update_display_name('Árvíztűrő Ödön') $$,
  'Ékezetes név választható'
);

select lives_ok(
  $$ select public.update_display_name('Kis-Bagoly_2.0') $$,
  'Kötőjel, aláhúzás és pont lehet a névben'
);

select lives_ok(
  $$ select public.update_display_name('Ali') $$,
  '3 karakteres név választható'
);

select lives_ok(
  $$ select public.update_display_name('Abcdefghijklmnopqrstuvwx') $$,
  '24 karakteres név választható'
);

-- Foglalt nevek
select throws_ok(
  $$ select public.update_display_name('ADMIN') $$,
  '22023',
  'display_name_reserved',
  'Foglalt név (admin) nem választható'
);

select throws_ok(
  $$ select public.update_display_name('  Aura ') $$,
  '22023',
  'display_name_reserved',
  'Foglalt név szóközökkel körülvéve sem választható'
);

-- Rossz formátum
select throws_ok(
  $$ select public.update_display_name('Al') $$,
  '22023',
  'display_name_invalid',
  'Túl rövid név (2 karakter)'
);

select throws_ok(
  $$ select public.update_display_name('Abcdefghijklmnopqrstuvwxy') $$,
  '22023',
  'display_name_invalid',
  'Túl hosszú név (25 karakter)'
);

select throws_ok(
  $$ select public.update_display_name('Bagoly 😀') $$,
  '22023',
  'display_name_invalid',
  'Emoji nem lehet a névben'
);

select throws_ok(
  $$ select public.update_display_name('-Bagoly') $$,
  '22023',
  'display_name_invalid',
  'A név nem kezdődhet írásjellel'
);

select throws_ok(
  $$ select public.update_display_name('Csendes  Bagoly') $$,
  '22023',
  'display_name_invalid',
  'Dupla szóköz nem lehet a névben'
);

select throws_ok(
  $$ select public.update_display_name('   ') $$,
  '22023',
  'display_name_invalid',
  'Üres név nem választható'
);

select throws_ok(
  $$ select public.update_display_name(null) $$,
  '22023',
  'display_name_invalid',
  'Hiányzó (null) név nem választható'
);

-- Megkerülési kísérletek
select throws_ok(
  $$ update public.profiles set display_name = 'Admin' where id = '00000000-0000-0000-0000-000000000002' $$,
  '42501',
  'permission denied for table profiles',
  'A nevet közvetlenül nem lehet átírni, csak az update_display_name-mel'
);

select throws_ok(
  $$ select * from public.reserved_names $$,
  '42501',
  'permission denied for table reserved_names',
  'A foglalt nevek listája az appból nem olvasható'
);

-- -----------------------------------------------------------------------------
-- Profil nélküli, illetve be nem jelentkezett hívó
-- -----------------------------------------------------------------------------

-- Érvényes token, de nincs mögötte (aktív) profil
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-000000000099","role":"authenticated","aal":"aal1"}';

select throws_ok(
  $$ select public.update_display_name('Szellem') $$,
  'P0001',
  'profile_not_found',
  'Profil nélkül nem lehet nevet választani'
);

-- Bejelentkezés nélkül (a Postgres "anon" szerepköre)
set local role anon;

select throws_ok(
  $$ select public.update_display_name('Valaki') $$,
  '42501',
  'permission denied for function update_display_name',
  'Bejelentkezés nélkül a függvény nem hívható'
);

select * from finish();

rollback;
