-- =============================================================================
-- Alkalmazás-beállítások és admin-napló (6. feladat)
--
-- app_settings: EGYSOROS tábla az admin által állítható értékekkel. Minden
--   feature a saját oszlopait a saját feladatában adja hozzá.
-- audit_log: ki, mit, mikor módosított (régi → új érték). Triggerek írják,
--   ezért egyetlen admin-módosítás sem maradhat ki belőle.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Napló
-- -----------------------------------------------------------------------------
create table public.audit_log (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  -- Ki módosított? Üres, ha nem felhasználó (pl. a Studio SQL-szerkesztője).
  -- Szándékosan nincs idegen kulcs: a napló akkor is megmarad, ha a fiókot törlik.
  actor_id uuid,
  table_name text not null,
  record_id text,
  action text not null check (action in ('INSERT', 'UPDATE', 'DELETE')),
  old_data jsonb,
  new_data jsonb
);

comment on table public.audit_log is 'Admin-napló: ki, mit, mikor módosított (csak triggerek írják)';

create index audit_log_created_at_idx on public.audit_log (created_at desc);

alter table public.audit_log enable row level security;

revoke all on table public.audit_log from anon, authenticated, service_role;

-- Csak olvasni lehet, és csak az admin, 2FA-val. Módosítani és törölni senki nem tudja.
grant select on table public.audit_log to authenticated;

create policy audit_log_select_admin
  on public.audit_log for select
  to authenticated
  using ((select private.is_admin()) and (select private.has_aal2()));


-- -----------------------------------------------------------------------------
-- Naplózó trigger: bármelyik táblára rátehető.
-- Paramétere a sor azonosítójának oszlopa (alapból 'id').
-- -----------------------------------------------------------------------------
create function private.write_audit_log()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  v_new jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
  v_key text := coalesce(tg_argv[0], 'id');
begin
  insert into public.audit_log (actor_id, table_name, record_id, action, old_data, new_data)
  values (
    (select auth.uid()),
    tg_table_name,
    coalesce(v_new, v_old) ->> v_key,
    tg_op,
    v_old,
    v_new
  );
  return null;
end;
$$;

-- Szerepkör-változás és letiltás/újraaktiválás naplózása (pl. host kinevezése, admin)
create trigger profiles_audit_role_change
  after update of role, is_active on public.profiles
  for each row
  when (old.role is distinct from new.role or old.is_active is distinct from new.is_active)
  execute function private.write_audit_log();


-- -----------------------------------------------------------------------------
-- Alkalmazás-beállítások (egyetlen sor)
-- -----------------------------------------------------------------------------
create table public.app_settings (
  -- Az azonosító csak 'true' lehet, ezért második sor nem jöhet létre
  id boolean primary key default true,
  -- Karbantartási mód: az app egy „Karbantartás” képernyőt mutat (9. feladat)
  maintenance_mode boolean not null default false,
  updated_at timestamptz not null default now(),

  constraint app_settings_single_row check (id)
);

comment on table public.app_settings is 'Az admin által állítható beállítások (egyetlen sor)';

insert into public.app_settings (id) values (true);

create trigger app_settings_set_updated_at
  before update on public.app_settings
  for each row execute function private.set_updated_at();

create trigger app_settings_audit
  after update on public.app_settings
  for each row execute function private.write_audit_log();

alter table public.app_settings enable row level security;

revoke all on table public.app_settings from anon, authenticated, service_role;

-- Olvasni mindenki tudja (az app ebből dolgozik). Írni csak a felsorolt
-- oszlopokat lehet: egy új beállításnál az oszlopot ide is fel kell venni.
grant select on table public.app_settings to authenticated;
grant update (maintenance_mode) on table public.app_settings to authenticated;

create policy app_settings_select
  on public.app_settings for select
  to authenticated
  using (true);

-- Módosítani csak az admin tudja, 2FA-val
create policy app_settings_update_admin
  on public.app_settings for update
  to authenticated
  using ((select private.is_admin()) and (select private.has_aal2()))
  with check ((select private.is_admin()) and (select private.has_aal2()));
