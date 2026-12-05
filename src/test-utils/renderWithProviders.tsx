import { QueryClient } from '@tanstack/react-query';
import { render, renderHook, type RenderOptions } from '@testing-library/react-native';
import type { ReactElement, ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ServiceProvider, type Services } from '@/core/di/ServiceProvider';
import { QueryProvider } from '@/core/query/QueryProvider';
import { SessionProvider } from '@/features/auth/application/SessionProvider';
import { I18nProvider, type LanguagePreference, useLanguageStore } from '@/shared/i18n';
import { ThemeProvider } from '@/shared/theme';

import { createFakeServices } from './fakeServices';

/** Tesztben nincs valódi kijelző, ezért megadjuk a „képernyő” méretét és a széleket. */
const TEST_SAFE_AREA = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

export type ProvidersOptions = {
  /** A felület nyelve a tesztben. Alapból magyar, hogy a tesztek a magyar szövegeket keressék */
  language?: LanguagePreference;
  /** Az app szolgáltatásai. Alapból egy üres „szerver”, ahol senki nincs bejelentkezve */
  services?: Services;
};

/**
 * Az app providerei a teszt számára: minden teszt saját, üres gyorsítótárat kap.
 * A navigációs tesztek (renderRouter) ezt közvetlenül is használják `wrapper`-ként.
 */
export function createTestProviders({
  language = 'hu',
  services = createFakeServices(),
}: ProvidersOptions = {}) {
  useLanguageStore.setState({ preference: language });
  const queryClient = new QueryClient({
    // Tesztben nincs újrapróbálás (gyorsabb), és nincs időzített takarítás sem (gcTime),
    // különben a Jest a teszt után is futó időzítőre panaszkodna
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { gcTime: Infinity },
    },
  });

  return function TestProviders({ children }: { children: ReactNode }) {
    return (
      <SafeAreaProvider initialMetrics={TEST_SAFE_AREA}>
        <QueryProvider client={queryClient}>
          <ServiceProvider services={services}>
            <SessionProvider>
              <I18nProvider>
                <ThemeProvider>{children}</ThemeProvider>
              </I18nProvider>
            </SessionProvider>
          </ServiceProvider>
        </QueryProvider>
      </SafeAreaProvider>
    );
  };
}

export type RenderWithProvidersOptions = Omit<RenderOptions, 'wrapper'> & ProvidersOptions;

/**
 * Ugyanaz, mint az RNTL `render`, csak a komponenst az app providereibe csomagolja
 * (biztonságos terület, adatlekérés, szolgáltatások, munkamenet, nyelv, téma).
 * Minden komponensteszt ezt hívja.
 */
export function renderWithProviders(
  ui: ReactElement,
  { language, services, ...options }: RenderWithProvidersOptions = {},
) {
  return render(ui, { wrapper: createTestProviders({ language, services }), ...options });
}

/** Ugyanaz hookokhoz: az RNTL `renderHook` az app providereivel. */
export function renderHookWithProviders<Result>(
  hook: () => Result,
  options: ProvidersOptions = {},
) {
  return renderHook(hook, { wrapper: createTestProviders(options) });
}
