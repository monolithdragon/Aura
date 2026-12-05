import { AppError } from '@/core/errors/AppError';

import { shouldRetry } from './queryClient';

describe('shouldRetry', () => {
  const networkError = new AppError('NETWORK', 'Nincs internet');

  it('hálózati hibánál kétszer próbálja újra', () => {
    expect(shouldRetry(0, networkError)).toBe(true);
    expect(shouldRetry(1, networkError)).toBe(true);
    expect(shouldRetry(2, networkError)).toBe(false);
  });

  it('más hibánál nem próbálja újra: az újra is ugyanaz lenne', () => {
    expect(shouldRetry(0, new AppError('FORBIDDEN', 'Tiltott'))).toBe(false);
    expect(shouldRetry(0, new Error('Ismeretlen'))).toBe(false);
  });
});
