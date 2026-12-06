import { Stack } from 'expo-router';

import { useStackScreenOptions } from './stackScreenOptions';

/**
 * Az admin dashboard saját navigációja (a `src/app/staff/admin/_layout.tsx` ezt mutatja).
 *
 * Hogy ki nyithatja meg, azt az AppNavigator dönti el: ott EGY védelem zárja le a teljes
 * `staff/admin` mappát. Így egy új szekció útvonala magától védett, nem lehet „elfelejteni”.
 *
 * Itt minden képernyőn látszik a fejléc. A dashboard „vissza” nyila a munkatársi
 * kezdőképernyőre visz.
 */
export function AdminNavigator() {
  const screenOptions = useStackScreenOptions();
  return <Stack screenOptions={{ ...screenOptions, headerShown: true }} />;
}
