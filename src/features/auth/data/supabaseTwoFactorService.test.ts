import { AuthApiError, AuthRetryableFetchError, type SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@/infrastructure/supabase/database.types';

import { createSupabaseTwoFactorService } from './supabaseTwoFactorService';

type Factor = { id: string; status: 'verified' | 'unverified'; factor_type: 'totp' };

/** A Supabase válaszainak alakja: vagy adat, vagy hiba. */
type Result<T> = { data: T | null; error: unknown };

/** A `listFactors()` válasza: az `all` mindent, a `totp` csak az igazolt faktorokat tartalmazza. */
function factorsResponse(factors: Factor[]): Result<{ all: Factor[]; totp: Factor[] }> {
  return {
    data: { all: factors, totp: factors.filter((factor) => factor.status === 'verified') },
    error: null,
  };
}

/** Egy „ál” Supabase kliens a megadott faktorokkal. */
function fakeSupabase(factors: Factor[] = []) {
  const mfa = {
    listFactors: jest.fn(async () => factorsResponse(factors)),
    unenroll: jest.fn(async () => ({ data: {}, error: null })),
    enroll: jest.fn(async () => ({
      data: {
        id: 'factor-new',
        type: 'totp',
        totp: { secret: 'ABCDEFGH', uri: 'otpauth://totp/Aura:host?secret=ABCDEFGH', qr_code: '' },
      },
      error: null,
    })),
    challengeAndVerify: jest.fn(async (): Promise<Result<object>> => ({ data: {}, error: null })),
  };
  const service = createSupabaseTwoFactorService({
    auth: { mfa },
  } as unknown as SupabaseClient<Database>);
  return { service, mfa };
}

describe('supabaseTwoFactorService', () => {
  it('a beállított hitelesítő app azonosítója, vagy null, ha még nincs', async () => {
    const withApp = fakeSupabase([{ id: 'factor-1', status: 'verified', factor_type: 'totp' }]);
    const halfDone = fakeSupabase([{ id: 'factor-2', status: 'unverified', factor_type: 'totp' }]);

    await expect(withApp.service.getVerifiedFactorId()).resolves.toBe('factor-1');
    await expect(halfDone.service.getVerifiedFactorId()).resolves.toBeNull();
  });

  it('új beállítás előtt törli a félbehagyottat, és „Aura” néven kér új kulcsot', async () => {
    const { service, mfa } = fakeSupabase([
      { id: 'factor-old', status: 'unverified', factor_type: 'totp' },
    ]);

    const enrollment = await service.startEnrollment();

    expect(mfa.unenroll).toHaveBeenCalledWith({ factorId: 'factor-old' });
    expect(mfa.enroll).toHaveBeenCalledWith({ factorType: 'totp', issuer: 'Aura' });
    expect(enrollment).toEqual({
      factorId: 'factor-new',
      secret: 'ABCDEFGH',
      uri: 'otpauth://totp/Aura:host?secret=ABCDEFGH',
    });
  });

  it('a kódot a megadott faktorral ellenőrzi', async () => {
    const { service, mfa } = fakeSupabase();

    await service.verify('factor-1', '123456');

    expect(mfa.challengeAndVerify).toHaveBeenCalledWith({ factorId: 'factor-1', code: '123456' });
  });

  it('hibás kód: VALIDATION', async () => {
    const { service, mfa } = fakeSupabase();
    mfa.challengeAndVerify.mockResolvedValueOnce({
      data: {},
      error: new AuthApiError('Invalid TOTP code entered', 422, 'mfa_verification_failed'),
    });

    await expect(service.verify('factor-1', '000000')).rejects.toMatchObject({
      code: 'VALIDATION',
    });
  });

  it('hálózati hiba: NETWORK', async () => {
    const { service, mfa } = fakeSupabase();
    mfa.listFactors.mockResolvedValueOnce({
      data: null,
      error: new AuthRetryableFetchError('fetch failed', 0),
    });

    await expect(service.getVerifiedFactorId()).rejects.toMatchObject({ code: 'NETWORK' });
  });
});
