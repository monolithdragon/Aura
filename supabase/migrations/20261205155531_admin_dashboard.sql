-- =============================================================================
-- Admin dashboard: áttekintés és napló (9. feladat)
--
-- Két új szerveroldali függvény (RPC) az admin dashboardhoz. Egyik sem
-- SECURITY DEFINER: a HÍVÓ jogaival futnak, ezért az RLS szabályok rájuk is
-- érvényesek (csak azt látják, amit a hívó is láthat). Az elején ráadásul
-- kifejezetten ellenőrzik, hogy a hívó admin-e, 2FA-val. Ha nem, érthető hibát
-- adnak ('forbidden'), nem csendben üres eredményt.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Admin-ellenőrzés: aktív admin, kétlépcsős azonosítással (aal2) belépve.
-- Ha nem, 'forbidden' hiba (az app HTTP 403-at kap). A 9b. feladat
-- host-kezelő függvényei is ezzel kezdenek.
-- -----------------------------------------------------------------------------
create function private.require_admin()
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if not ((select private.is_admin()) and (select private.has_aal2())) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
end;
$$;

grant execute on function private.require_admin() to authenticated;


-- -----------------------------------------------------------------------------
-- Áttekintés: összesített számok. Személyes adatot és üzenettartalmat nem ad.
--
-- Az app így hívja: supabase.rpc('admin_overview').single()
-- A későbbi feladatok új számokkal bővítik (pl. 27.: hívásperc). Mivel így a
-- visszaadott oszlopok változnak, előbb `drop function`, utána `create function`.
-- -----------------------------------------------------------------------------
create function public.admin_overview()
returns table (
  active_hosts integer,
  inactive_hosts integer,
  anonymous_users integer,
  named_anonymous_users integer,
  new_anonymous_users_7d integer
)
language plpgsql
stable
set search_path = ''
as $$
begin
  perform private.require_admin();

  -- Az admin (2FA-val) az RLS szerint minden profilt lát, így itt mindenki beleszámít
  return query
    select
      (count(*) filter (where p.role = 'host' and p.is_active))::integer,
      (count(*) filter (where p.role = 'host' and not p.is_active))::integer,
      (count(*) filter (where p.role = 'anonymous'))::integer,
      (count(*) filter (where p.role = 'anonymous' and p.display_name is not null))::integer,
      (count(*) filter (
        where p.role = 'anonymous' and p.created_at > now() - interval '7 days'
      ))::integer
    from public.profiles p;
end;
$$;

comment on function public.admin_overview() is
  'Admin dashboard: összesített számok (csak admin, 2FA-val)';


-- -----------------------------------------------------------------------------
-- Napló, lapozva: a legújabb bejegyzések elöl, a módosító nevével együtt.
--
-- Lapozás „kurzorral”: az első oldalhoz nem kell paraméter, a következőhöz az
-- előző oldal utolsó (legrégebbi) bejegyzésének azonosítója kell (before_id).
-- Egy oldal legfeljebb 100 bejegyzés.
--
-- Az app így hívja: supabase.rpc('admin_audit_log', { before_id, page_size })
-- -----------------------------------------------------------------------------
create function public.admin_audit_log(before_id bigint default null, page_size integer default 30)
returns table (
  id bigint,
  created_at timestamptz,
  actor_id uuid,
  actor_name text,
  table_name text,
  record_id text,
  action text,
  old_data jsonb,
  new_data jsonb
)
language plpgsql
stable
set search_path = ''
as $$
begin
  perform private.require_admin();

  -- Minden oszlopnév előtt ott a tábla rövid neve (a., p.): a függvény kimeneti
  -- oszlopai (id, created_at, …) ugyanilyen nevű változók, és összekeverednének.
  return query
    select
      a.id,
      a.created_at,
      a.actor_id,
      p.display_name::text,
      a.table_name,
      a.record_id,
      a.action,
      a.old_data,
      a.new_data
    from public.audit_log a
    left join public.profiles p on p.id = a.actor_id
    where before_id is null or a.id < before_id
    order by a.id desc
    limit least(greatest(coalesce(page_size, 30), 1), 100);
end;
$$;

comment on function public.admin_audit_log(bigint, integer) is
  'Admin dashboard: a napló lapozva, a legújabb elöl (csak admin, 2FA-val)';


-- -----------------------------------------------------------------------------
-- Jogosultságok: csak bejelentkezett felhasználó hívhatja (a függvény maga
-- ellenőrzi, hogy admin-e). A bejelentkezés nélküli "anon" nem.
-- -----------------------------------------------------------------------------
revoke execute on function public.admin_overview() from public, anon;
revoke execute on function public.admin_audit_log(bigint, integer) from public, anon;
grant execute on function public.admin_overview() to authenticated;
grant execute on function public.admin_audit_log(bigint, integer) to authenticated;
