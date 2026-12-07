import { SplashScreen } from 'expo-router';

import { env } from '@/core/config/env';
import { ServiceProvider, type Services } from '@/core/di/ServiceProvider';
import { createLogger } from '@/core/logger/logger';
import { QueryProvider } from '@/core/query/QueryProvider';
import { createSupabaseAdminRepository } from '@/features/admin/data/supabaseAdminRepository';
import { createSupabaseAppSettingsRepository } from '@/features/app-settings/data/supabaseAppSettingsRepository';
import { SessionProvider } from '@/features/auth/application/SessionProvider';
import { createSupabaseAuthService } from '@/features/auth/data/supabaseAuthService';
import { createSupabaseTwoFactorService } from '@/features/auth/data/supabaseTwoFactorService';
import { createSupabaseConversationRepository } from '@/features/chat/data/supabaseConversationRepository';
import { createSupabaseHostDirectory } from '@/features/host-directory/data/supabaseHostDirectory';
import { createSupabaseHostManagement } from '@/features/host-management/data/supabaseHostManagement';
import { AppNavigator } from '@/features/navigation/ui/AppNavigator';
import { createSupabaseProfileRepository } from '@/features/profile/data/supabaseProfileRepository';
import { supabase } from '@/infrastructure/supabase/client';
import { logSupabaseDiagnostics } from '@/infrastructure/supabase/devDiagnostics';
import { I18nProvider } from '@/shared/i18n';
import { ThemeProvider } from '@/shared/theme';

const logger = createLogger('RootLayout');

logger.info('Az alkalmazás elindult', { appEnv: env.EXPO_PUBLIC_APP_ENV });

// Az indítóképernyő (splash) addig marad, amíg ki nem derül, mit kell mutatni (lásd AppNavigator).
// Így nem villan fel az onboarding annak, aki már be van jelentkezve.
void SplashScreen.preventAutoHideAsync();

// Fejlesztés közben induláskor ellenőrizzük a backend-kapcsolatot (az eredmény a terminálban látszik)
if (__DEV__) {
  void logSupabaseDiagnostics();
}

/**
 * Kompozíciós gyökér: itt dől el, melyik interfész mögött melyik megvalósítás dolgozik.
 * Az app a Supabase-t használja, a tesztek ugyanezeket az interfészeket memóriában működő
 * „ál” változatokkal kapják meg (test-utils/fakeServices.ts).
 */
const services: Services = {
  auth: createSupabaseAuthService(supabase),
  twoFactor: createSupabaseTwoFactorService(supabase),
  profiles: createSupabaseProfileRepository(supabase),
  admin: createSupabaseAdminRepository(supabase),
  appSettings: createSupabaseAppSettingsRepository(supabase),
  hosts: createSupabaseHostManagement(supabase),
  hostDirectory: createSupabaseHostDirectory(supabase),
  conversations: createSupabaseConversationRepository(supabase),
};

/**
 * Gyökér elrendezés – minden képernyő ebbe ágyazódik.
 * Itt vannak a globális providerek: nyelv, téma, adatlekérés, szolgáltatások, munkamenet.
 * A navigáció (ki mit láthat) az AppNavigatorban van.
 */
export default function RootLayout() {
  return (
    <I18nProvider>
      <ThemeProvider>
        <QueryProvider>
          <ServiceProvider services={services}>
            <SessionProvider>
              <AppNavigator />
            </SessionProvider>
          </ServiceProvider>
        </QueryProvider>
      </ThemeProvider>
    </I18nProvider>
  );
}
