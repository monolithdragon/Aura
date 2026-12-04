import { z } from 'zod';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { keyValueStorage } from '@/infrastructure/storage/keyValueStorage';

import { ACCENTS, type AccentName } from './colors';
import { DEFAULT_ACCENT, DEFAULT_THEME_MODE, THEME_MODES, type ThemeMode } from './theme';

type ThemeState = {
  mode: ThemeMode;
  accent: AccentName;
  setMode: (mode: ThemeMode) => void;
  setAccent: (accent: AccentName) => void;
};

/**
 * A mentett adat ellenőrzése. A telefonon tárolt adatban sem bízunk meg vakon:
 * egy hibás vagy elavult érték (pl. egy azóta megszűnt akcentus szín) mezőnként
 * az alapértékre áll vissza, ahelyett hogy minden indításkor összeomlasztaná az appot.
 */
const storedThemeSchema = z.object({
  mode: z.enum(THEME_MODES).catch(DEFAULT_THEME_MODE),
  accent: z.enum(ACCENTS).catch(DEFAULT_ACCENT),
});

/**
 * A felhasználó témaválasztása (helyi állapot, Zustand).
 * A `persist` minden változást elment a telefonra, és induláskor visszatölti.
 */
export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      mode: DEFAULT_THEME_MODE,
      accent: DEFAULT_ACCENT,
      setMode: (mode) => set({ mode }),
      setAccent: (accent) => set({ accent }),
    }),
    {
      // A kulcs, amely alatt a telefonon tároljuk. Ne nevezd át, különben elveszik a mentett érték!
      name: 'aura.theme',
      // Az adat „alakjának” verziója. Ha egyszer megváltozik, a `migrate` alakítja át a régit.
      version: 1,
      storage: createJSONStorage(() => keyValueStorage),
      // Csak az értékeket mentjük, a függvényeket (setMode, setAccent) nem
      partialize: ({ mode, accent }) => ({ mode, accent }),
      // Betöltéskor: a mentett adat ellenőrzése, majd összefésülése az alapállapottal
      merge: (stored, current) => {
        const result = storedThemeSchema.safeParse(stored);
        return result.success ? { ...current, ...result.data } : current;
      },
    },
  ),
);
