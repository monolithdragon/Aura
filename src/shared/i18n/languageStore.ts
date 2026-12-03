import { create } from 'zustand';

import { DEFAULT_LANGUAGE_PREFERENCE, type LanguagePreference } from './languages';

type LanguageState = {
  preference: LanguagePreference;
  setPreference: (preference: LanguagePreference) => void;
};

/**
 * A felhasználó nyelvválasztása (helyi állapot, Zustand) – ugyanaz a minta, mint a themeStore.
 * TODO(4. feladat): mentés a készülékre (`persist`), hogy újraindítás után is megmaradjon.
 */
export const useLanguageStore = create<LanguageState>()((set) => ({
  preference: DEFAULT_LANGUAGE_PREFERENCE,
  setPreference: (preference) => set({ preference }),
}));
