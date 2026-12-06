// A Supabase Edge Runtime saját típusai (pl. EdgeRuntime)
import '@supabase/functions-js/edge-runtime.d.ts';
import { withSupabase } from '@supabase/server';

import { createHost } from './createHost.ts';

/**
 * admin-create-host: új host létrehozása az admin dashboardról (9b. feladat).
 *
 * Az app így hívja:
 *   supabase.functions.invoke('admin-create-host', { body: { email, password, displayName } })
 *
 * Miért Edge Function? Új fiókot jelszóval csak a Supabase titkos kulcsával lehet
 * létrehozni (`auth.admin.createUser`), és ez a kulcs nem kerülhet az appba. A függvény
 * a szerveren fut, a kulcsot a Supabase adja neki (`SUPABASE_SECRET_KEYS`).
 *
 * Ki hívhatja? A `withSupabase({ auth: 'user' })` csak bejelentkezett felhasználó érvényes
 * belépőjegyét (JWT) engedi át. Hogy a hívó admin-e (2FA-val), azt az adatbázis dönti el
 * (`admin_check_new_host`): a lépések leírása a createHost.ts-ben van.
 *
 * - `ctx.supabase`: a HÍVÓ nevében dolgozik (az ő jogaival, az RLS rá is érvényes)
 * - `ctx.supabaseAdmin`: a titkos kulccsal dolgozik (mindent megtehet), csak a fiókhoz
 */
export default {
  fetch: withSupabase({ auth: 'user' }, (req, ctx) =>
    createHost(req, {
      async callAsCaller(fn, args) {
        const { error } = await ctx.supabase.rpc(fn, args);
        return error ? { message: error.message } : null;
      },

      async createAccount(email, password) {
        const { data, error } = await ctx.supabaseAdmin.auth.admin.createUser({
          email,
          password,
          // Nem küldünk megerősítő e-mailt: a fiókot az admin hozza létre
          email_confirm: true,
        });
        if (error) {
          return { error: { code: error.code, status: error.status, message: error.message } };
        }
        return { id: data.user.id };
      },

      async deleteAccount(id) {
        const { error } = await ctx.supabaseAdmin.auth.admin.deleteUser(id);
        return error ? { code: error.code, status: error.status, message: error.message } : null;
      },
    }),
  ),
};
