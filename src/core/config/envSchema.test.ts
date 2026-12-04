import { AppError } from '@/core/errors/AppError';

import { parseEnv } from './envSchema';

/** Egy érvényes, helyi fejlesztői beállítás – a tesztek ebből indulnak ki. */
const VALID_ENV = {
  EXPO_PUBLIC_APP_ENV: 'development',
  EXPO_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321',
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_teszt',
};

describe('parseEnv', () => {
  it('érvényes beállítást elfogad', () => {
    expect(parseEnv(VALID_ENV)).toEqual(VALID_ENV);
  });

  it('hiányzó változónál AppError-t dob', () => {
    expect(() => parseEnv({})).toThrow(AppError);
  });

  it('ismeretlen környezetnévnél hibát dob, és megnevezi a hibás változót', () => {
    expect(() => parseEnv({ ...VALID_ENV, EXPO_PUBLIC_APP_ENV: 'staging' })).toThrow(
      /EXPO_PUBLIC_APP_ENV/,
    );
  });

  it('érvénytelen Supabase címnél hibát dob', () => {
    expect(() => parseEnv({ ...VALID_ENV, EXPO_PUBLIC_SUPABASE_URL: '127.0.0.1:54321' })).toThrow(
      /EXPO_PUBLIC_SUPABASE_URL/,
    );
  });

  it('a titkos (secret) kulcsot elutasítja, és figyelmeztet', () => {
    expect(() =>
      parseEnv({ ...VALID_ENV, EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_abc' }),
    ).toThrow(/TITKOS/);
  });

  it('a régi formátumú (JWT) kulcsot elutasítja', () => {
    expect(() =>
      parseEnv({
        ...VALID_ENV,
        EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'eyJhbGciOiJIUzI1NiJ9.e30.x',
      }),
    ).toThrow(/sb_publishable_/);
  });

  it('éles buildben csak https címet fogad el', () => {
    expect(() => parseEnv({ ...VALID_ENV, EXPO_PUBLIC_APP_ENV: 'production' })).toThrow(/https/);
    expect(
      parseEnv({
        ...VALID_ENV,
        EXPO_PUBLIC_APP_ENV: 'production',
        EXPO_PUBLIC_SUPABASE_URL: 'https://abcdefgh.supabase.co',
      }).EXPO_PUBLIC_APP_ENV,
    ).toBe('production');
  });
});
