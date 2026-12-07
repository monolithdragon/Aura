import { fireEvent, screen } from '@testing-library/react-native';

import { AppError } from '@/core/errors/AppError';
import { createFakeServices, type FakeServices, makeProfile } from '@/test-utils/fakeServices';
import { renderWithProviders } from '@/test-utils/renderWithProviders';
import type { LanguagePreference } from '@/shared/i18n';

import { HostDirectoryScreen, type HostDirectoryScreenProps } from './HostDirectoryScreen';

/** A „szerveren” két aktív host, egy letiltott és az admin (ő is host). */
const HOSTS = [
  makeProfile({
    id: 'host-1',
    role: 'host',
    displayName: 'Napsugár',
    bio: 'Szívesen meghallgatlak, ha nehéz napod volt.',
  }),
  makeProfile({ id: 'host-2', role: 'host', displayName: 'Bátor Fenyő' }),
  makeProfile({ id: 'host-3', role: 'host', displayName: 'Letiltott Lili', isActive: false }),
  makeProfile({ id: 'admin-1', role: 'admin', displayName: 'Hajnal' }),
];

/** Egy anonim felhasználó (Csendes Bagoly) a hostlistával. */
function renderDirectory({
  services = createFakeServices({ signedInAs: makeProfile(), otherProfiles: HOSTS }),
  language,
  ...props
}: Partial<HostDirectoryScreenProps> & {
  services?: FakeServices;
  language?: LanguagePreference;
} = {}) {
  return renderWithProviders(
    <HostDirectoryScreen
      onOpenHost={jest.fn()}
      onOpenSettings={jest.fn()}
      onOpenDesignSystem={jest.fn()}
      {...props}
    />,
    { services, language },
  );
}

describe('HostDirectoryScreen', () => {
  it('a nevén köszönti a felhasználót, és megmutatja az alkalmazás nevét és szlogenjét', async () => {
    await renderDirectory();

    expect(await screen.findByText('Szia, Csendes Bagoly!')).toBeTruthy();
    expect(screen.getByText('Aura')).toBeTruthy();
    expect(screen.getByText('Itt mindig meghallgatnak.')).toBeTruthy();
  });

  it('az aktív hostokat (és az admint) név szerint mutatja, a letiltottat nem', async () => {
    await renderDirectory();

    const names = (await screen.findAllByRole('button', { name: /Napsugár|Bátor|Hajnal|Lili/ }))
      // A gomb neve a host neve
      .map((button) => button.props.accessibilityLabel as string);
    expect(names).toEqual(['Bátor Fenyő', 'Hajnal', 'Napsugár']);
  });

  it('a bemutatkozás elejét is mutatja, és jelzi, ha még nincs', async () => {
    await renderDirectory();

    expect(await screen.findByText('Szívesen meghallgatlak, ha nehéz napod volt.')).toBeTruthy();
    expect(screen.getAllByText('Még nem írt bemutatkozást.')).toHaveLength(2);
  });

  it('egy hostra koppintva megnyitja a profilját', async () => {
    const onOpenHost = jest.fn();
    await renderDirectory({ onOpenHost });

    await fireEvent.press(await screen.findByRole('button', { name: 'Napsugár' }));

    expect(onOpenHost).toHaveBeenCalledWith('host-1');
  });

  it('ha még nincs host, ezt megírja', async () => {
    await renderDirectory({ services: createFakeServices({ signedInAs: makeProfile() }) });

    expect(
      await screen.findByText('Most még nincs elérhető host. Nézz vissza később!'),
    ).toBeTruthy();
  });

  it('hálózati hibánál megírja, és újrapróbálható', async () => {
    const services = createFakeServices({ signedInAs: makeProfile(), otherProfiles: HOSTS });
    services.hostDirectory.listHosts.mockRejectedValueOnce(new AppError('NETWORK', 'offline'));
    await renderDirectory({ services });

    expect(await screen.findByText(/Nem érjük el a szervert/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Újrapróbálás' }));

    expect(await screen.findByRole('button', { name: 'Napsugár' })).toBeTruthy();
  });

  it('a Beállítások gomb a beállításokat nyitja meg', async () => {
    const onOpenSettings = jest.fn();
    await renderDirectory({ onOpenSettings });

    await fireEvent.press(screen.getByRole('button', { name: 'Beállítások' }));

    expect(onOpenSettings).toHaveBeenCalledTimes(1);
  });

  it('angol nyelven angolul jelenik meg', async () => {
    await renderDirectory({ language: 'en' });

    expect(await screen.findByText('Hi, Csendes Bagoly!')).toBeTruthy();
    expect(screen.getByText('Someone here always listens.')).toBeTruthy();
  });
});
