export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export type LogContext = Record<string, unknown>;

/**
 * Naplózó interfész – a kód ettől függ, nem közvetlenül a console-tól.
 *
 * 🔒 ADATVÉDELEM: soha ne naplózz üzenettartalmat, felhasználónevet,
 * e-mail címet, tokent vagy bármilyen személyes adatot!
 */
export interface Logger {
  debug(message: string, context?: LogContext): void;
  info(message: string, context?: LogContext): void;
  warn(message: string, context?: LogContext): void;
  error(message: string, context?: LogContext): void;
}

const LEVEL_PRIORITY: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

/** Fejlesztés közben mindent látunk, éles buildben csak a figyelmeztetéseket és hibákat. */
const MIN_LEVEL: LogLevel = __DEV__ ? 'debug' : 'warn';

const WRITERS: Record<LogLevel, (...args: unknown[]) => void> = {
  debug: (...args) => console.debug(...args),
  info: (...args) => console.info(...args),
  warn: (...args) => console.warn(...args),
  error: (...args) => console.error(...args),
};

function write(level: LogLevel, scope: string, message: string, context?: LogContext): void {
  if (LEVEL_PRIORITY[level] < LEVEL_PRIORITY[MIN_LEVEL]) {
    return;
  }

  const line = `[${level.toUpperCase()}] [${scope}] ${message}`;
  const args: unknown[] = context ? [line, context] : [line];
  WRITERS[level](...args);
}

/**
 * Létrehoz egy naplózót a megadott hatókörrel.
 * @example const logger = createLogger('ChatService');
 */
export function createLogger(scope: string): Logger {
  return {
    debug: (message, context) => write('debug', scope, message, context),
    info: (message, context) => write('info', scope, message, context),
    warn: (message, context) => write('warn', scope, message, context),
    error: (message, context) => write('error', scope, message, context),
  };
}
