import {
  AuthApiError,
  AuthRetryableFetchError,
  FunctionsFetchError,
  FunctionsHttpError,
} from '@supabase/supabase-js';

import { fromAuthError, fromFunctionsError, fromPostgrestError } from './errors';

describe('fromPostgrestError', () => {
  const error = { message: 'valami', code: '' };

  it('0-s állapotkód: a kérés nem jutott el a szerverig', () => {
    expect(fromPostgrestError(error, 0).code).toBe('NETWORK');
  });

  it('az ismert állapotkódokat a megfelelő kategóriára fordítja', () => {
    expect(fromPostgrestError(error, 401).code).toBe('UNAUTHORIZED');
    expect(fromPostgrestError(error, 403).code).toBe('FORBIDDEN');
    expect(fromPostgrestError(error, 429).code).toBe('RATE_LIMITED');
    expect(fromPostgrestError(error, 500).code).toBe('UNKNOWN');
  });

  it('megőrzi az eredeti hibát a naplózáshoz', () => {
    expect(fromPostgrestError(error, 500).originalError).toBe(error);
  });
});

describe('fromFunctionsError', () => {
  /** Egy Edge Function válasza: állapotkód és törzs (a `response.json()` ezt adja). */
  function httpError(status: number, body: unknown) {
    return new FunctionsHttpError({
      status,
      json: async () => {
        if (body === undefined) {
          throw new SyntaxError('Unexpected end of JSON input');
        }
        return body;
      },
    });
  }

  it('hálózati hiba → NETWORK', async () => {
    const error = await fromFunctionsError(new FunctionsFetchError(new TypeError('offline')));
    expect(error.code).toBe('NETWORK');
  });

  it('a válasz hibakódja lesz az üzenet, a kategória az állapotkódból jön', async () => {
    await expect(
      fromFunctionsError(httpError(409, { error: 'email_taken' })),
    ).resolves.toMatchObject({ code: 'UNKNOWN', message: 'email_taken' });
    await expect(fromFunctionsError(httpError(403, { error: 'forbidden' }))).resolves.toMatchObject(
      {
        code: 'FORBIDDEN',
        message: 'forbidden',
      },
    );
    await expect(fromFunctionsError(httpError(401, {}))).resolves.toMatchObject({
      code: 'UNAUTHORIZED',
    });
  });

  it('ha a törzs nem JSON, a kód ismeretlen, de a kategória megvan', async () => {
    const error = await fromFunctionsError(httpError(429, undefined));
    expect(error.code).toBe('RATE_LIMITED');
    expect(error.message).not.toBe('');
  });
});

describe('fromAuthError', () => {
  it('hálózati hiba → NETWORK', () => {
    expect(fromAuthError(new AuthRetryableFetchError('fetch failed', 0)).code).toBe('NETWORK');
  });

  it('túl sok próbálkozás (429) → RATE_LIMITED', () => {
    const error = new AuthApiError('Request rate limit reached', 429, 'over_request_rate_limit');
    expect(fromAuthError(error).code).toBe('RATE_LIMITED');
  });

  it('kikapcsolt anonim belépés → CONFIG, a megoldás leírásával', () => {
    const error = new AuthApiError(
      'Anonymous sign-ins are disabled',
      422,
      'anonymous_provider_disabled',
    );
    const appError = fromAuthError(error);

    expect(appError.code).toBe('CONFIG');
    expect(appError.message).toContain('enable_anonymous_sign_ins');
  });

  it('hibás e-mail-cím vagy jelszó → UNAUTHORIZED', () => {
    const error = new AuthApiError('Invalid login credentials', 400, 'invalid_credentials');
    expect(fromAuthError(error).code).toBe('UNAUTHORIZED');
  });

  it('hibás 2FA kód → VALIDATION', () => {
    const error = new AuthApiError('Invalid TOTP code entered', 422, 'mfa_verification_failed');
    expect(fromAuthError(error).code).toBe('VALIDATION');
  });

  it('kikapcsolt 2FA (TOTP) → CONFIG, a megoldás leírásával', () => {
    const error = new AuthApiError('MFA enroll is disabled', 422, 'mfa_totp_enroll_not_enabled');
    const appError = fromAuthError(error);

    expect(appError.code).toBe('CONFIG');
    expect(appError.message).toContain('auth.mfa.totp');
  });

  it('minden más hiba → UNKNOWN', () => {
    expect(fromAuthError(new Error('???')).code).toBe('UNKNOWN');
  });
});
