import { isSupportedLanguage, resolveLanguage } from './languages';

describe('resolveLanguage', () => {
  it('a felhasználó választása felülírja a telefon nyelvét', () => {
    expect(resolveLanguage('de', ['hu-HU'])).toBe('de');
    expect(resolveLanguage('hu', [])).toBe('hu');
  });

  it('„system” módban a telefon első támogatott nyelvét választja', () => {
    expect(resolveLanguage('system', ['hu'])).toBe('hu');
    // A francia nem támogatott, ezért a lista következő eleme, a német nyer
    expect(resolveLanguage('system', ['fr-FR', 'de-AT', 'en-US'])).toBe('de');
  });

  it('érti a régiós és a kisbetűs/nagybetűs nyelvkódokat', () => {
    expect(resolveLanguage('system', ['EN-gb'])).toBe('en');
    expect(resolveLanguage('system', ['de_CH'])).toBe('de');
  });

  it('ha egyik nyelv sem támogatott, angolra vált', () => {
    expect(resolveLanguage('system', ['fr', 'es'])).toBe('en');
    expect(resolveLanguage('system', [])).toBe('en');
    expect(resolveLanguage('system', [null, undefined, ''])).toBe('en');
  });
});

describe('isSupportedLanguage', () => {
  it('csak a hu, en és de nyelvet fogadja el', () => {
    expect(isSupportedLanguage('hu')).toBe(true);
    expect(isSupportedLanguage('de')).toBe(true);
    expect(isSupportedLanguage('fr')).toBe(false);
    expect(isSupportedLanguage('HU')).toBe(false);
  });
});
