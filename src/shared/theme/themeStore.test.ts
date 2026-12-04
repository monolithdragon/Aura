import { keyValueStorage } from '@/infrastructure/storage/keyValueStorage';

import { DEFAULT_ACCENT, DEFAULT_THEME_MODE } from './theme';
import { useThemeStore } from './themeStore';

const KEY = 'aura.theme';

/** Úgy írja be az adatot a tárba, ahogy a `persist` menti: { state, version }. */
function saveToStorage(state: unknown, version = 1) {
  keyValueStorage.setItem(KEY, JSON.stringify({ state, version }));
}

describe('themeStore', () => {
  beforeEach(() => {
    useThemeStore.setState({ mode: DEFAULT_THEME_MODE, accent: DEFAULT_ACCENT });
    keyValueStorage.removeItem(KEY);
  });

  it('elmenti a választást a telefonra (a függvényeket nem)', () => {
    useThemeStore.getState().setMode('dark');
    useThemeStore.getState().setAccent('teal');

    expect(JSON.parse(keyValueStorage.getItem(KEY) ?? '{}')).toEqual({
      state: { mode: 'dark', accent: 'teal' },
      version: 1,
    });
  });

  it('újraindításkor visszatölti a mentett választást', async () => {
    saveToStorage({ mode: 'dark', accent: 'rose' });

    // A rehydrate() újra beolvassa a tárat – mintha az app újraindult volna
    await useThemeStore.persist.rehydrate();

    expect(useThemeStore.getState()).toMatchObject({ mode: 'dark', accent: 'rose' });
  });

  it('a hibás mentett értéket mezőnként az alapértékre állítja', async () => {
    saveToStorage({ mode: 'lila', accent: 'teal' });

    await useThemeStore.persist.rehydrate();

    expect(useThemeStore.getState()).toMatchObject({ mode: DEFAULT_THEME_MODE, accent: 'teal' });
    // A függvények a betöltés után is megmaradnak
    expect(typeof useThemeStore.getState().setMode).toBe('function');
  });

  it('sérült adatnál sem omlik össze, hanem az alapértékekkel megy tovább', async () => {
    keyValueStorage.setItem(KEY, 'ez nem JSON');

    await useThemeStore.persist.rehydrate();

    expect(useThemeStore.getState()).toMatchObject({
      mode: DEFAULT_THEME_MODE,
      accent: DEFAULT_ACCENT,
    });
  });
});
