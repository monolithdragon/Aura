import { z } from 'zod';

import { AppError } from '@/core/errors/AppError';

/** A Supabase nyilvános kulcsának eleje. Ez az egyetlen kulcs, ami az appba kerülhet. */
const PUBLISHABLE_KEY_PREFIX = 'sb_publishable_';
/** A Supabase TITKOS kulcsának eleje. Ez soha nem kerülhet az appba! */
const SECRET_KEY_PREFIX = 'sb_secret_';

/**
 * A környezeti változók sémája – itt sorolunk fel minden változót, amit az app használ.
 *
 * ⚠️ Minden EXPO_PUBLIC_ kezdetű változó bekerül az alkalmazás kódjába,
 * így bárki kiolvashatja. Titkos kulcsot SOHA ne tegyél ide!
 */
export const envSchema = z
  .object({
    EXPO_PUBLIC_APP_ENV: z.enum(['development', 'preview', 'production']),

    /** A Supabase címe. Helyben: http://127.0.0.1:54321, a felhőben: https://<azonosító>.supabase.co */
    EXPO_PUBLIC_SUPABASE_URL: z.url({
      protocol: /^https?$/,
      error: 'Érvényes http:// vagy https:// cím kell (pl. http://127.0.0.1:54321).',
    }),

    /** A Supabase NYILVÁNOS kulcsa (sb_publishable_…). */
    EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z
      .string()
      // A biztonsági háló: ha valaki véletlenül a titkos kulcsot másolná be, az app el sem indul
      .refine((key) => !key.startsWith(SECRET_KEY_PREFIX), {
        error: 'Ez a TITKOS (secret) kulcs! Az appba csak a nyilvános (sb_publishable_…) kerülhet.',
        abort: true,
      })
      .refine((key) => key.startsWith(PUBLISHABLE_KEY_PREFIX), {
        error: 'A nyilvános kulcs sb_publishable_ kezdetű (a Supabase-ben: Publishable key).',
      }),
  })
  // Éles appban a forgalom csak titkosított (https) kapcsolaton mehet
  .refine(
    (env) =>
      env.EXPO_PUBLIC_APP_ENV !== 'production' ||
      env.EXPO_PUBLIC_SUPABASE_URL.startsWith('https://'),
    {
      error: 'Éles (production) buildben csak https:// cím lehet.',
      path: ['EXPO_PUBLIC_SUPABASE_URL'],
    },
  );

/** A validált beállítások típusa – a sémából automatikusan származtatva. */
export type Env = z.infer<typeof envSchema>;

/**
 * Ellenőrzi és típusossá alakítja a nyers környezeti változókat.
 * Hibás vagy hiányzó értéknél azonnal, érthető üzenettel hibát dob ("fail fast").
 */
export function parseEnv(rawEnv: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(rawEnv);

  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.map(String).join('.')}: ${issue.message}`)
      .join('; ');

    throw new AppError('CONFIG', `Hibás környezeti beállítás (.env): ${details}`);
  }

  return result.data;
}
