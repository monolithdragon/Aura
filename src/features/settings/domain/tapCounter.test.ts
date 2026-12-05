import { createTapCounter } from './tapCounter';

/** Egy számláló „kézi órával”: a teszt maga lépteti az időt. */
function counterWithClock() {
  let time = 0;
  const counter = createTapCounter({ taps: 7, maxGapMs: 1000, now: () => time });
  return {
    /** Koppintás `gapMs` ezredmásodperccel az előző után. */
    tapAfter(gapMs: number) {
      time += gapMs;
      return counter.tap();
    },
  };
}

describe('createTapCounter', () => {
  it('a hetedik gyors koppintásra jelez, előtte nem', () => {
    const { tapAfter } = counterWithClock();

    const results = Array.from({ length: 7 }, () => tapAfter(300));

    expect(results).toEqual([false, false, false, false, false, false, true]);
  });

  it('egy hosszabb szünet után elölről kezdi a számolást', () => {
    const { tapAfter } = counterWithClock();
    for (let i = 0; i < 6; i++) {
      tapAfter(300);
    }

    // Szünet: ez már az új sorozat első koppintása
    expect(tapAfter(1500)).toBe(false);
    const rest = Array.from({ length: 6 }, () => tapAfter(300));

    expect(rest).toEqual([false, false, false, false, false, true]);
  });

  it('jelzés után újra hét koppintás kell', () => {
    const { tapAfter } = counterWithClock();
    for (let i = 0; i < 7; i++) {
      tapAfter(300);
    }

    expect(tapAfter(300)).toBe(false);
  });
});
