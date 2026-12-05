-- =============================================================================
-- A regisztrációs Auth hook: csak anonim fiók jöhet létre magától
-- =============================================================================
begin;

select plan(6);

-- Egy új anonim fiók (ilyen eseményt küld a Supabase Auth a függvénynek)
select is(
  public.hook_before_user_created(
    '{"metadata": {"name": "before-user-created"}, "user": {"is_anonymous": true}}'
  ),
  '{}'::jsonb,
  'Anonim fiók létrejöhet (üres válasz)'
);

-- Nyilvános e-mailes regisztráció (signUp) vagy meghívó
select is(
  public.hook_before_user_created(
    '{"user": {"is_anonymous": false, "email": "valaki@example.com"}}'
  ),
  '{"error": {"http_code": 403, "message": "signup_not_allowed"}}'::jsonb,
  'E-mailes regisztráció: elutasítva, 403-mal'
);

select is(
  public.hook_before_user_created('{"user": {}}') -> 'error' ->> 'message',
  'signup_not_allowed',
  'Hiányzó is_anonymous mező: elutasítva (kétség esetén tilt)'
);

-- Ki futtathatja?
select ok(
  has_function_privilege('supabase_auth_admin', 'public.hook_before_user_created(jsonb)', 'EXECUTE'),
  'A Supabase Auth (supabase_auth_admin) futtathatja'
);

select ok(
  not has_function_privilege('authenticated', 'public.hook_before_user_created(jsonb)', 'EXECUTE'),
  'A bejelentkezett felhasználó (az app) nem futtathatja'
);

select ok(
  not has_function_privilege('service_role', 'public.hook_before_user_created(jsonb)', 'EXECUTE'),
  'A service_role sem futtathatja (nincs rá szüksége)'
);

select * from finish();

rollback;
