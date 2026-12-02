import { z } from 'zod';

import { AppError } from '@/core/errors/AppError';

/**
 * A környezeti változók sémája – itt sorolunk fel minden változót, amit az app használ.
 *
 * ⚠️ Minden EXPO_PUBLIC_ kezdetű változó bekerül az alkalmazás kódjába,
 * így bárki kiolvashatja. Titkos kulcsot SOHA ne tegyél ide!
 */
export const envSchema = z.object({
  EXPO_PUBLIC_APP_ENV: z.enum(['development', 'preview', 'production']),
});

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
