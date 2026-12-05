/**
 * Az alkalmazásban előforduló hibák kategóriái.
 * Új kategóriát csak akkor vegyél fel, ha a felületnek másképp kell reagálnia rá.
 */
export type AppErrorCode =
  | 'UNKNOWN'
  | 'CONFIG'
  | 'NETWORK'
  | 'RATE_LIMITED'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'VALIDATION';

/**
 * Egységes hibatípus az egész alkalmazásban.
 *
 * - `code`: a felület ez alapján dönt (pl. NETWORK → „Nincs internetkapcsolat”)
 * - `message`: fejlesztőknek szóló leírás (nem feltétlenül a felhasználónak)
 * - `originalError`: az eredeti, elkapott hiba – naplózáshoz
 */
export class AppError extends Error {
  readonly code: AppErrorCode;
  readonly originalError?: unknown;

  constructor(code: AppErrorCode, message: string, originalError?: unknown) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.originalError = originalError;
    // Biztosítja, hogy az `instanceof AppError` lefordított (transpiled) kódban is működjön
    Object.setPrototypeOf(this, new.target.prototype);
  }

  /** Bármilyen elkapott értéket (`catch (error)`) AppError-rá alakít. */
  static from(error: unknown): AppError {
    if (error instanceof AppError) {
      return error;
    }
    if (error instanceof Error) {
      return new AppError('UNKNOWN', error.message, error);
    }
    return new AppError('UNKNOWN', 'Ismeretlen hiba történt.', error);
  }
}
