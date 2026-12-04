import Constants from 'expo-constants';

import { env } from '@/core/config/env';

import { resolveDevServerUrl } from './devServerUrl';

/**
 * A Supabase elérése: cím és nyilvános kulcs.
 * Fejlesztés közben a helyi címet a telefon számára is elérhetővé alakítjuk (lásd devServerUrl.ts).
 */
export const supabaseConfig = {
  url: __DEV__
    ? resolveDevServerUrl(env.EXPO_PUBLIC_SUPABASE_URL, Constants.expoConfig?.hostUri)
    : env.EXPO_PUBLIC_SUPABASE_URL,
  publishableKey: env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
};
