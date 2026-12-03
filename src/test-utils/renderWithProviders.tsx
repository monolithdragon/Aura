import { render, type RenderOptions } from '@testing-library/react-native';
import type { ReactElement, ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { I18nProvider, type LanguagePreference, useLanguageStore } from '@/shared/i18n';
import { ThemeProvider } from '@/shared/theme';

/** Tesztben nincs valódi kijelző, ezért megadjuk a „képernyő” méretét és a széleket. */
const TEST_SAFE_AREA = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

function TestProviders({ children }: { children: ReactNode }) {
  return (
    <SafeAreaProvider initialMetrics={TEST_SAFE_AREA}>
      <I18nProvider>
        <ThemeProvider>{children}</ThemeProvider>
      </I18nProvider>
    </SafeAreaProvider>
  );
}

export type RenderWithProvidersOptions = Omit<RenderOptions, 'wrapper'> & {
  /** A felület nyelve a tesztben. Alapból magyar, hogy a tesztek a magyar szövegeket keressék */
  language?: LanguagePreference;
};

/**
 * Ugyanaz, mint az RNTL `render`, csak a komponenst az app providereibe csomagolja
 * (biztonságos terület, nyelv, téma). Minden komponensteszt ezt hívja.
 */
export function renderWithProviders(
  ui: ReactElement,
  { language = 'hu', ...options }: RenderWithProvidersOptions = {},
) {
  useLanguageStore.setState({ preference: language });
  return render(ui, { wrapper: TestProviders, ...options });
}
