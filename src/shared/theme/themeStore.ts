import { create } from 'zustand';

import type { AccentName } from './colors';
import { DEFAULT_ACCENT, DEFAULT_THEME_MODE, type ThemeMode } from './theme';

type ThemeState = {
  mode: ThemeMode;
  accent: AccentName;
  setMode: (mode: ThemeMode) => void;
  setAccent: (accent: AccentName) => void;
};

/**
 * A felhasználó témaválasztása (helyi állapot, Zustand).
 * TODO(4. feladat): mentés a készülékre (`persist`), hogy újraindítás után is megmaradjon.
 */
export const useThemeStore = create<ThemeState>()((set) => ({
  mode: DEFAULT_THEME_MODE,
  accent: DEFAULT_ACCENT,
  setMode: (mode) => set({ mode }),
  setAccent: (accent) => set({ accent }),
}));
