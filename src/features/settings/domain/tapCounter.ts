/** A rejtett staff belépéshez ennyiszer kell a verziószámra koppintani... */
export const SECRET_TAP_COUNT = 7;
/** ...és két koppintás között legfeljebb ennyi idő (ms) telhet el. */
export const SECRET_TAP_MAX_GAP_MS = 1000;

export type TapCounterOptions = {
  /** Hány gyors koppintás kell */
  taps: number;
  /** Ennél hosszabb szünet után elölről kezdődik a számolás (ms) */
  maxGapMs: number;
  /** A pontos idő (ms). Tesztben kicserélhető */
  now?: () => number;
};

/**
 * Gyors koppintásokat számol (mint az Android „fejlesztői beállításai”). Egy kis szünet
 * után elölről kezdi, így véletlenül nem nyílik meg semmi.
 */
export function createTapCounter({ taps, maxGapMs, now = Date.now }: TapCounterOptions) {
  let count = 0;
  let lastTapAt = Number.NEGATIVE_INFINITY;

  return {
    /** Egy koppintás. Igazat ad, ha ezzel lett meg a szükséges szám (utána elölről kezdi). */
    tap(): boolean {
      const time = now();
      count = time - lastTapAt <= maxGapMs ? count + 1 : 1;
      lastTapAt = time;
      if (count < taps) {
        return false;
      }
      count = 0;
      lastTapAt = Number.NEGATIVE_INFINITY;
      return true;
    },
  };
}
