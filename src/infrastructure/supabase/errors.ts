import { isAuthApiError, isAuthRetryableFetchError } from '@supabase/supabase-js';

import { AppError } from '@/core/errors/AppError';

/** A Supabase adat-API (PostgREST) hibájának számunkra fontos része. */
export type PostgrestErrorLike = {
  message: string;
  code: string;
};

/**
 * A Supabase adat-API hibáját (`from(...)`, `rpc(...)`) AppError-rá alakítja a válasz
 * állapotkódja (HTTP status) alapján. A 0 azt jelenti: a kérés el sem jutott a szerverig
 * (nincs internet, vagy nem fut a szerver).
 */
export function fromPostgrestError(error: PostgrestErrorLike, status: number): AppError {
  switch (status) {
    case 0:
      return new AppError('NETWORK', error.message, error);
    case 401:
      return new AppError('UNAUTHORIZED', error.message, error);
    case 403:
      return new AppError('FORBIDDEN', error.message, error);
    case 404:
      return new AppError('NOT_FOUND', error.message, error);
    case 429:
      return new AppError('RATE_LIMITED', error.message, error);
    default:
      return new AppError('UNKNOWN', error.message, error);
  }
}

/** A Supabase Auth (bejelentkezés) hibáját AppError-rá alakítja. */
export function fromAuthError(error: unknown): AppError {
  // A kérés el sem jutott a szerverig
  if (isAuthRetryableFetchError(error)) {
    return new AppError('NETWORK', error.message, error);
  }
  if (isAuthApiError(error)) {
    // Túl sok kérés ugyanarról az IP-címről (pl. anonim belépésből óránként 30)
    if (error.status === 429) {
      return new AppError('RATE_LIMITED', error.message, error);
    }
    // Hibás e-mail-cím vagy jelszó (a szerver szándékosan nem árulja el, melyik)
    if (error.code === 'invalid_credentials') {
      return new AppError('UNAUTHORIZED', error.message, error);
    }
    // Hibás 2FA kód (vagy elkésett: a kód 30 másodpercenként változik)
    if (error.code === 'mfa_verification_failed') {
      return new AppError('VALIDATION', error.message, error);
    }
    // Fejlesztői hiba: a Supabase-ben nincs bekapcsolva az anonim belépés
    if (error.code === 'anonymous_provider_disabled') {
      return new AppError(
        'CONFIG',
        'Az anonim belépés ki van kapcsolva. Helyben: supabase/config.jsonc → ' +
          'enable_anonymous_sign_ins, a felhőben: Dashboard → Authentication → Sign In / Providers.',
        error,
      );
    }
    // Fejlesztői hiba: a Supabase-ben nincs bekapcsolva a hitelesítő appos 2FA (TOTP)
    if (
      error.code === 'mfa_totp_enroll_not_enabled' ||
      error.code === 'mfa_totp_verify_not_enabled'
    ) {
      return new AppError(
        'CONFIG',
        'A kétlépcsős azonosítás (TOTP) ki van kapcsolva. Helyben: supabase/config.jsonc → ' +
          'auth.mfa.totp, a felhőben: Dashboard → Authentication → Multi-Factor.',
        error,
      );
    }
  }
  return AppError.from(error);
}
