import { Stack } from 'expo-router';

import { env } from '@/core/config/env';
import { createLogger } from '@/core/logger/logger';

const logger = createLogger('RootLayout');

logger.info('Az alkalmazás elindult', { appEnv: env.EXPO_PUBLIC_APP_ENV });

/**
 * Gyökér elrendezés – minden képernyő ebbe ágyazódik.
 * Később ide kerülnek a globális providerek (téma, nyelv, adatlekérés, DI).
 */
export default function RootLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
