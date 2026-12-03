import { Redirect } from 'expo-router';

import { DesignShowcaseScreen } from '@/features/design-showcase/ui/DesignShowcaseScreen';

/**
 * Fejlesztői útvonal: aura://design-system
 * Éles buildben a kezdőképernyőre irányít, így a felhasználók nem látják.
 */
export default function DesignSystemRoute() {
  if (!__DEV__) {
    return <Redirect href="/" />;
  }
  return <DesignShowcaseScreen />;
}
