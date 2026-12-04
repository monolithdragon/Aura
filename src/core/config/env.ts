import { parseEnv } from './envSchema';

/**
 * Az alkalmazás validált környezeti beállításai.
 *
 * Az Expo build közben a `process.env.EXPO_PUBLIC_...` kifejezéseket a tényleges
 * értékre cseréli. Ez CSAK akkor működik, ha minden változót így, teljes névvel
 * írunk ki – ezért nem adjuk át egyben a teljes `process.env` objektumot.
 */
export const env = parseEnv({
  EXPO_PUBLIC_APP_ENV: process.env.EXPO_PUBLIC_APP_ENV,
  EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
});
