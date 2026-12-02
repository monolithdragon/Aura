import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Az Aura dinamikus Expo konfigurációja.
 *
 * Az Expo először beolvassa az app.json-t, és a `config` paraméterben átadja ide.
 * Itt csak a projekt-specifikus értékeket írjuk felül; a sablon beállításai
 * (ikonok, splash, pluginek) az app.json-ban maradnak.
 */

const APP_NAME = 'Aura';
const APP_SLUG = 'aura';
/** Deep linkekhez: aura://... */
const URL_SCHEME = 'aura';
/**
 * Egyedi alkalmazás-azonosító az áruházakban (fordított domain).
 * ⚠️ CSERÉLD LE a sajátodra! Az áruházi megjelenés után már nem módosítható.
 */
const BUNDLE_ID = 'com.monolithdragon.aura';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: APP_NAME,
  slug: APP_SLUG,
  scheme: URL_SCHEME,
  // A világos/sötét téma követése (a 2. feladatban építünk rá)
  userInterfaceStyle: 'automatic',
  ios: {
    ...config.ios,
    bundleIdentifier: BUNDLE_ID,
  },
  android: {
    ...config.android,
    package: BUNDLE_ID,
  },
});
