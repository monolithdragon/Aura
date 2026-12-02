import { AppError } from '@/core/errors/AppError';

import { parseEnv } from './envSchema';

describe('parseEnv', () => {
  it('érvényes beállítást elfogad', () => {
    expect(parseEnv({ EXPO_PUBLIC_APP_ENV: 'development' })).toEqual({
      EXPO_PUBLIC_APP_ENV: 'development',
    });
  });

  it('hiányzó változónál AppError-t dob', () => {
    expect(() => parseEnv({})).toThrow(AppError);
  });

  it('ismeretlen környezetnévnél hibát dob, és megnevezi a hibás változót', () => {
    expect(() => parseEnv({ EXPO_PUBLIC_APP_ENV: 'staging' })).toThrow(/EXPO_PUBLIC_APP_ENV/);
  });
});
