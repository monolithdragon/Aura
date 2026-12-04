import { keyValueStorage } from '@/infrastructure/storage/keyValueStorage';

import { DEFAULT_LANGUAGE_PREFERENCE } from './languages';
import { useLanguageStore } from './languageStore';

const KEY = 'aura.language';

describe('languageStore', () => {
  beforeEach(() => {
    useLanguageStore.setState({ preference: DEFAULT_LANGUAGE_PREFERENCE });
    keyValueStorage.removeItem(KEY);
  });

  it('elmenti a választott nyelvet a telefonra', () => {
    useLanguageStore.getState().setPreference('de');

    expect(JSON.parse(keyValueStorage.getItem(KEY) ?? '{}')).toEqual({
      state: { preference: 'de' },
      version: 1,
    });
  });

  it('újraindításkor visszatölti a mentett nyelvet', async () => {
    keyValueStorage.setItem(KEY, JSON.stringify({ state: { preference: 'en' }, version: 1 }));

    await useLanguageStore.persist.rehydrate();

    expect(useLanguageStore.getState().preference).toBe('en');
  });

  it('nem támogatott mentett nyelvnél „Rendszer” lesz', async () => {
    keyValueStorage.setItem(KEY, JSON.stringify({ state: { preference: 'fr' }, version: 1 }));

    await useLanguageStore.persist.rehydrate();

    expect(useLanguageStore.getState().preference).toBe('system');
  });
});
