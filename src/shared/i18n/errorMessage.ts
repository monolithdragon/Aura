import type { TFunction } from 'i18next';

import { AppError } from '@/core/errors/AppError';

/**
 * Egy elkapott hiba általános, a felhasználónak szóló üzenetként: nincs kapcsolat, túl sok
 * kérés, nincs jogosultság, vagy „valami hiba történt”.
 *
 * Az egy-egy képernyőre jellemző hibákat (pl. „ez a név foglalt”) a képernyő maga kezeli,
 * ez csak a „maradékra” való.
 */
export function errorMessage(t: TFunction, error: unknown): string {
  if (error instanceof AppError) {
    switch (error.code) {
      case 'NETWORK':
        return t('errors.network');
      case 'RATE_LIMITED':
        return t('errors.rateLimited');
      case 'FORBIDDEN':
        return t('errors.forbidden');
    }
  }
  return t('errors.unknown');
}
