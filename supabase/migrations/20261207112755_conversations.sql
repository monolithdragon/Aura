-- =============================================================================
-- Hostlista és beszélgetések (10. feladat)
--
-- Az anonim felhasználó a hostlistából választ hostot, és vele beszélgetést
-- indít. Hostonként egyet: ha már van, ugyanazt kapja vissza. Az üzenetek a
-- 11. feladatban jönnek (messages tábla), a csoportok a 16.-ban.
--
-- Ki mit lát?
--   - Egy beszélgetést csak a tagjai látnak, és közülük is csak az aktív
--     felhasználó: a munkatárs (host, admin) csak 2FA-val (aal2), a letiltott
--     senki.
--   - Az admin sem látja mások beszélgetéseit: a dashboard csak összesített
--     számokat mutathat, azt sem, hogy ki kivel beszélget.
--
-- A hostok a profiljukon egy rövid bemutatkozást is írhatnak (bio). Ezt az
-- anonim felhasználók a hostlistában és a hostprofilon látják.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Bemutatkozás a profilon. Csak a munkatárs írhatja (update_bio), legfeljebb
-- 300 karakter. Üres helyett NULL: így nincs kétféle „nincs bemutatkozás”.
-- -----------------------------------------------------------------------------
alter table public.profiles
  add column bio text,
  add constraint profiles_bio_length check (bio is null or char_length(bio) between 1 and 300);

comment on column public.profiles.bio is 'A host rövid bemutatkozása (a hostlistában látszik)';


-- -----------------------------------------------------------------------------
-- Aktív-e a bejelentkezett felhasználó, azaz beszélgethet-e?
--   - az anonim felhasználó, ha nincs letiltva (a letiltásuk a 29. feladatban jön);
--   - a munkatárs (host, admin), ha nincs letiltva, ÉS 2FA-val lépett be (aal2).
-- A beszélgetések minden szabálya ezt kéri: a letiltott és a 2FA nélküli
-- munkatárs így egyetlen beszélgetéshez sem fér hozzá.
--
-- SECURITY DEFINER: a profilt az RLS megkerülésével olvassa (mint az is_admin()).
-- -----------------------------------------------------------------------------
create function private.is_active_user()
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
      and is_active
      and (role = 'anonymous' or (select private.has_aal2()))
  );
$$;

grant execute on function private.is_active_user() to authenticated;


-- -----------------------------------------------------------------------------
-- Beszélgetések
-- -----------------------------------------------------------------------------

-- 'direct' = egy anonim felhasználó és egy host (10. feladat), 'group' = csoport (16. feladat)
create type public.conversation_type as enum ('direct', 'group');

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  type public.conversation_type not null default 'direct',
  -- A host: a közvetlen beszélgetésben a beszélgetőtárs, a csoportban a létrehozója.
  -- Ha egy fiókot törölnek, a beszélgetései is törlődnek (hostot ezért csak letiltunk).
  host_id uuid not null references public.profiles (id) on delete cascade,
  -- Az anonim felhasználó (csak a közvetlen beszélgetésben)
  anonymous_id uuid references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),

  constraint conversations_direct_has_anonymous check (type <> 'direct' or anonymous_id is not null)
);

comment on table public.conversations is
  'Beszélgetések: anonim felhasználó és host között (később csoportok is)';

-- Egy anonim felhasználó és egy host között csak EGY közvetlen beszélgetés lehet.
-- Ez akkor is véd, ha az app kétszer küldi el ugyanazt a kérést (pl. dupla koppintás).
create unique index conversations_direct_pair
  on public.conversations (host_id, anonymous_id)
  where type = 'direct';

-- Az idegen kulcsokhoz (gyors keresés és törlés)
create index conversations_host_id_idx on public.conversations (host_id);
create index conversations_anonymous_id_idx on public.conversations (anonymous_id);


-- -----------------------------------------------------------------------------
-- A beszélgetések tagjai. A jogosultsági szabályok ebből dolgoznak: egy
-- beszélgetéshez (és a 11. feladattól az üzeneteihez) csak a tagja fér hozzá.
-- A 11. feladat ide kerül az olvasottság (last_read_at) is.
-- -----------------------------------------------------------------------------
create table public.conversation_members (
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),

  primary key (conversation_id, user_id)
);

comment on table public.conversation_members is 'Ki melyik beszélgetés tagja';

create index conversation_members_user_id_idx on public.conversation_members (user_id);


-- -----------------------------------------------------------------------------
-- Jogosultságok: mindkét tábla „nulláról” indul. Az app csak olvashat, írni
-- csak a szerveroldali függvények (RPC) tudnak.
-- -----------------------------------------------------------------------------
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;

revoke all on table public.conversations from anon, authenticated, service_role;
revoke all on table public.conversation_members from anon, authenticated, service_role;

grant select on table public.conversations to authenticated;
grant select on table public.conversation_members to authenticated;

-- A saját tagságait látja (ha aktív, munkatársként 2FA-val)
create policy conversation_members_select
  on public.conversation_members for select
  to authenticated
  using (user_id = (select auth.uid()) and (select private.is_active_user()));

-- Azokat a beszélgetéseket látja, amelyeknek tagja (ha aktív, munkatársként 2FA-val).
-- Az admint sem kivételezzük: mások beszélgetéseit ő sem látja.
create policy conversations_select
  on public.conversations for select
  to authenticated
  using (
    (select private.is_active_user())
    and id in (
      select m.conversation_id
      from public.conversation_members m
      where m.user_id = (select auth.uid())
    )
  );


-- -----------------------------------------------------------------------------
-- Ki kit láthat? A profilok szabálya egy új esettel bővül (4.): a beszélgetőtársak
-- látják egymás profilját. Így a host látja, kik írtak neki, az anonim pedig a
-- hostját akkor is, ha az admin azóta letiltotta. A beszélgetések szabálya (lent,
-- a belső lekérdezésben) itt is érvényes: a 2FA nélküli vagy letiltott munkatárs
-- senkit nem lát így.
-- -----------------------------------------------------------------------------
alter policy profiles_select
  on public.profiles
  using (
    -- 1. mindenki a saját profilját
    id = (select auth.uid())
    -- 2. mindenki az aktív hostokat (és az admint, aki szintén host): ez a hostlista
    or (role in ('host', 'admin') and is_active)
    -- 3. az admin, 2FA-val, mindenkit (dashboard, 9. feladat)
    or ((select private.is_admin()) and (select private.has_aal2()))
    -- 4. a beszélgetőtársait (10. feladat)
    or id in (
      select c.anonymous_id from public.conversations c where c.host_id = (select auth.uid())
      union all
      select c.host_id from public.conversations c where c.anonymous_id = (select auth.uid())
    )
  );


-- -----------------------------------------------------------------------------
-- Beszélgetés indítása egy hosttal. Ha már van közös beszélgetésük, azt adja
-- vissza (nem jön létre új). Az eredmény a beszélgetés azonosítója.
--
-- Csak aktív anonim felhasználó indíthat, aki már választott nevet, és csak
-- aktív host (vagy az admin, aki szintén host) felé. Munkatárs nem indíthat
-- beszélgetést: ő csak a meglévőkben válaszol.
--
-- Az app így hívja: supabase.rpc('start_direct_conversation', { target_host_id })
-- Hibakódok: not_authenticated, forbidden, host_not_found
-- -----------------------------------------------------------------------------
create function public.start_direct_conversation(target_host_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_conversation_id uuid;
begin
  if v_user_id is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  if not exists (
    select 1
    from public.profiles p
    where p.id = v_user_id
      and p.role = 'anonymous'
      and p.is_active
      and p.display_name is not null
  ) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  -- Ugyanaz a feltétel, mint amivel a host a hostlistában megjelenik
  if not exists (
    select 1
    from public.profiles p
    where p.id = target_host_id
      and p.role in ('host', 'admin')
      and p.is_active
      and p.display_name is not null
  ) then
    raise exception 'host_not_found' using errcode = 'P0001';
  end if;

  -- Ha már van ilyen beszélgetés, az egyedi index miatt nem jön létre új
  -- (akkor sem, ha két kérés egyszerre érkezik). Ilyenkor a meglévőt keressük ki.
  insert into public.conversations (type, host_id, anonymous_id)
  values ('direct', target_host_id, v_user_id)
  on conflict (host_id, anonymous_id) where type = 'direct' do nothing
  returning id into v_conversation_id;

  if v_conversation_id is null then
    select c.id into v_conversation_id
    from public.conversations c
    where c.type = 'direct'
      and c.host_id = target_host_id
      and c.anonymous_id = v_user_id;
  else
    insert into public.conversation_members (conversation_id, user_id) values
      (v_conversation_id, v_user_id),
      (v_conversation_id, target_host_id);
  end if;

  return v_conversation_id;
end;
$$;

comment on function public.start_direct_conversation(uuid) is
  'Beszélgetés indítása egy hosttal, vagy a meglévő visszaadása (csak anonim felhasználó)';


-- -----------------------------------------------------------------------------
-- A bejelentkezett munkatárs bemutatkozásának mentése. A szélein levágja a
-- szóközöket, az üres szöveg törli a bemutatkozást (NULL). A mentett szöveget
-- adja vissza.
--
-- Csak aktív munkatárs (host, admin) írhatja, 2FA-val. Az anonim felhasználónak
-- nincs bemutatkozása.
--
-- Az app így hívja: supabase.rpc('update_bio', { new_bio })
-- Hibakódok: not_authenticated, forbidden, bio_too_long
-- -----------------------------------------------------------------------------
create function public.update_bio(new_bio text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_bio text := nullif(btrim(new_bio), '');
begin
  if v_user_id is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  update public.profiles
  set bio = v_bio
  where id = v_user_id
    and role in ('host', 'admin')
    and is_active
    and (select private.has_aal2());

  if not found then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return v_bio;
exception
  -- A hosszt a tábla szabálya ellenőrzi (profiles_bio_length)
  when check_violation then
    raise exception 'bio_too_long' using errcode = '22023';
end;
$$;

comment on function public.update_bio(text) is
  'A munkatárs bemutatkozásának mentése (csak aktív munkatárs, 2FA-val)';


-- -----------------------------------------------------------------------------
-- Csak bejelentkezett felhasználó hívhatja (a függvény maga ellenőrzi, ki).
-- A bejelentkezés nélküli "anon" nem.
-- -----------------------------------------------------------------------------
revoke execute on function public.start_direct_conversation(uuid) from public, anon;
revoke execute on function public.update_bio(text) from public, anon;

grant execute on function public.start_direct_conversation(uuid) to authenticated;
grant execute on function public.update_bio(text) to authenticated;
