import { z } from 'zod';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { keyValueStorage } from '@/infrastructure/storage/keyValueStorage';

import {
  DEFAULT_LANGUAGE_PREFERENCE,
  LANGUAGE_PREFERENCES,
  type LanguagePreference,
} from './languages';

type LanguageState = {
  preference: LanguagePreference;
  setPreference: (preference: LanguagePreference) => void;
};

/** A mentett adat ellenőrzése: érvénytelen értéknél „Rendszer” lesz a nyelv. */
const storedLanguageSchema = z.object({
  preference: z.enum(LANGUAGE_PREFERENCES).catch(DEFAULT_LANGUAGE_PREFERENCE),
});

/**
 * A felhasználó nyelvválasztása (helyi állapot, Zustand) – ugyanaz a minta, mint a themeStore.
 * A `persist` minden változást elment a telefonra, és induláskor visszatölti.
 */
export const useLanguageStore = create<LanguageState>()(
  persist(
    (set) => ({
      preference: DEFAULT_LANGUAGE_PREFERENCE,
      setPreference: (preference) => set({ preference }),
    }),
    {
      // Ne nevezd át, különben elveszik a mentett érték!
      name: 'aura.language',
      version: 1,
      storage: createJSONStorage(() => keyValueStorage),
      partialize: ({ preference }) => ({ preference }),
      merge: (stored, current) => {
        const result = storedLanguageSchema.safeParse(stored);
        return result.success ? { ...current, ...result.data } : current;
      },
    },
  ),
);
