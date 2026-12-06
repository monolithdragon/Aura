import {
  FunctionsFetchError,
  FunctionsHttpError,
  isAuthApiError,
  isAuthRetryableFetchError,
} from '@supabase/supabase-js';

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

/**
 * Egy Edge Function hívásának (`supabase.functions.invoke`) hibáját AppError-rá alakítja.
 *
 * A mi függvényeink a hiba gépi kódját a válasz törzsében küldik: `{ "error": "email_taken" }`.
 * Ez lesz az AppError `message`-e, így a data réteg pontosan tudja, mi történt. A kategória
 * (`code`) az állapotkódból jön, mint a `fromPostgrestError`-nál.
 */
export async function fromFunctionsError(error: unknown): Promise<AppError> {
  // A kérés el sem jutott a függvényig (nincs internet, vagy lejárt az időkorlát)
  if (error instanceof FunctionsFetchError) {
    return new AppError('NETWORK', error.message, error);
  }
  if (error instanceof FunctionsHttpError) {
    const response = error.context as Response;
    const message = (await readErrorCode(response)) ?? error.message;
    switch (response.status) {
      case 401:
        return new AppError('UNAUTHORIZED', message, error);
      case 403:
        return new AppError('FORBIDDEN', message, error);
      case 404:
        return new AppError('NOT_FOUND', message, error);
      case 429:
        return new AppError('RATE_LIMITED', message, error);
      default:
        return new AppError('UNKNOWN', message, error);
    }
  }
  return AppError.from(error);
}

/** A válasz törzséből a hiba gépi kódja (`{ "error": "…" }`), ha van. */
async function readErrorCode(response: Response): Promise<string | null> {
  try {
    const body: unknown = await response.json();
    if (typeof body === 'object' && body !== null && 'error' in body) {
      return typeof body.error === 'string' ? body.error : null;
    }
  } catch {
    // Nem JSON a válasz (pl. a Supabase saját hibaoldala): a kód ismeretlen
  }
  return null;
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
