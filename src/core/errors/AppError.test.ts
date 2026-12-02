import { AppError } from './AppError';

describe('AppError', () => {
  it('megőrzi a hibakódot és az üzenetet', () => {
    const error = new AppError('NETWORK', 'Nincs internet');

    expect(error).toBeInstanceOf(AppError);
    expect(error).toBeInstanceOf(Error);
    expect(error.code).toBe('NETWORK');
    expect(error.message).toBe('Nincs internet');
  });

  it('from(): a meglévő AppError-t változatlanul adja vissza', () => {
    const original = new AppError('FORBIDDEN', 'Tiltott művelet');

    expect(AppError.from(original)).toBe(original);
  });

  it('from(): sima Error-ból UNKNOWN kódú AppError-t készít, és megőrzi az eredetit', () => {
    const cause = new Error('Valami elromlott');
    const error = AppError.from(cause);

    expect(error.code).toBe('UNKNOWN');
    expect(error.message).toBe('Valami elromlott');
    expect(error.originalError).toBe(cause);
  });

  it('from(): nem Error típusú értékből is AppError-t készít', () => {
    const error = AppError.from('szöveges hiba');

    expect(error.code).toBe('UNKNOWN');
    expect(error.originalError).toBe('szöveges hiba');
  });
});
