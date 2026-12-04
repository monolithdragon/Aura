-- =============================================================================
-- Biztonsági alapszabályok – MINDEN táblára és függvényre érvényesek.
--
-- Ez a teszt a későbbi feladatok új tábláit és függvényeit is automatikusan
-- ellenőrzi: ha valahol elfelejted az RLS-t vagy a jogok lezárását, itt bukik el.
-- =============================================================================
begin;

select plan(4);

-- 1. Minden táblán be van kapcsolva az RLS (sorszintű jogosultság)
select is_empty(
  $$
    select c.relname
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind in ('r', 'p')
      and not c.relrowsecurity
  $$,
  'Minden public táblán be van kapcsolva az RLS'
);

-- 2. A bejelentkezés nélküli kérés ("anon" szerepkör) egyetlen táblához sem fér hozzá
select is_empty(
  $$
    select c.relname
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind in ('r', 'p', 'v', 'm', 'f')
      and (
        has_table_privilege('anon', c.oid, 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
        or has_any_column_privilege('anon', c.oid, 'SELECT, INSERT, UPDATE, REFERENCES')
      )
  $$,
  'Az anon szerepkörnek egyetlen public táblához sincs joga'
);

-- 3. Az "anon" szerepkör egyetlen saját függvényünket sem futtathatja
select is_empty(
  $$
    select p.oid::regprocedure::text
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private')
      and has_function_privilege('anon', p.oid, 'EXECUTE')
      -- a bővítmények (extension) saját függvényei nem a mieink
      and not exists (
        select 1 from pg_depend d
        where d.classid = 'pg_proc'::regclass and d.objid = p.oid and d.deptype = 'e'
      )
  $$,
  'Az anon szerepkör egyetlen public/private függvényt sem futtathat'
);

-- 4. Minden SECURITY DEFINER függvénynek rögzített a search_path-ja
--    (különben egy azonos nevű, máshol létrehozott objektum „eltéríthetné”)
select is_empty(
  $$
    select p.oid::regprocedure::text
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private')
      and p.prosecdef
      and not exists (
        select 1 from unnest(coalesce(p.proconfig, '{}')) as setting
        where setting like 'search\_path=%'
      )
  $$,
  'Minden SECURITY DEFINER függvénynek rögzített a search_path-ja'
);

select * from finish();

rollback;
