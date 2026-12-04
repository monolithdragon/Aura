import Constants from 'expo-constants';

import { env } from './env';

/**
 * Az app verziója az app.json `version` mezőjéből (pl. „1.0.0”).
 * Kiadáskor (31. feladat) ott emeljük, ezért a kódban sehol nincs beégetve.
 */
export function getAppVersion(): string {
  return Constants.expoConfig?.version ?? '0.0.0';
}

/**
 * A Névjegyben megjelenő verziószöveg. Éles buildben csak a szám („1.0.0”),
 * fejlesztés és tesztelés közben a környezet is látszik („1.0.0 · development”),
 * így egy hibajelzésnél azonnal kiderül, melyik változatról van szó.
 */
export function getVersionLabel(): string {
  const version = getAppVersion();
  const appEnv = env.EXPO_PUBLIC_APP_ENV;
  return appEnv === 'production' ? version : `${version} · ${appEnv}`;
}
