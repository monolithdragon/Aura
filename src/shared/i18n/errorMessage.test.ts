import { AppError } from '@/core/errors/AppError';

import { errorMessage } from './errorMessage';
import { i18n } from './i18n';

const t = i18n.getFixedT('hu');

describe('errorMessage', () => {
  it.each([
    ['NETWORK', 'Nem érjük el a szervert. Ellenőrizd az internetkapcsolatot, és próbáld újra.'],
    ['RATE_LIMITED', 'Túl sok próbálkozás. Várj egy kicsit, és próbáld újra.'],
    ['FORBIDDEN', 'Ehhez nincs jogosultságod.'],
    ['UNKNOWN', 'Valami hiba történt. Próbáld újra.'],
  ] as const)('%s kódú hiba: a hozzá illő üzenet', (code, expected) => {
    expect(errorMessage(t, new AppError(code, 'teszt'))).toBe(expected);
  });

  it('bármilyen más hiba: „Valami hiba történt”', () => {
    expect(errorMessage(t, new Error('ismeretlen'))).toBe('Valami hiba történt. Próbáld újra.');
  });
});
