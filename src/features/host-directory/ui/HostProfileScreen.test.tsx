import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { AppError } from '@/core/errors/AppError';
import { createFakeServices, type FakeServices, makeProfile } from '@/test-utils/fakeServices';
import { renderWithProviders } from '@/test-utils/renderWithProviders';

import { HostProfileScreen } from './HostProfileScreen';

const NAPSUGAR = makeProfile({
  id: 'host-1',
  role: 'host',
  displayName: 'Napsugár',
  bio: 'Szívesen meghallgatlak, ha nehéz napod volt.',
});

/** Egy anonim felhasználó (Csendes Bagoly) és Napsugár, a host. */
function createServices(hosts = [NAPSUGAR]) {
  return createFakeServices({ signedInAs: makeProfile(), otherProfiles: hosts });
}

function renderProfile(
  services: FakeServices,
  hostId = 'host-1',
  onConversationStarted = jest.fn(),
) {
  return renderWithProviders(
    <HostProfileScreen hostId={hostId} onConversationStarted={onConversationStarted} />,
    { services },
  );
}

describe('HostProfileScreen', () => {
  it('megmutatja a host nevét és bemutatkozását', async () => {
    await renderProfile(createServices());

    expect(await screen.findByText('Napsugár')).toBeTruthy();
    expect(screen.getByText('Szívesen meghallgatlak, ha nehéz napod volt.')).toBeTruthy();
    expect(screen.getByText('A beszélgetéseteket az appban csak ti ketten látjátok.')).toBeTruthy();
  });

  it('jelzi, ha a host még nem írt bemutatkozást', async () => {
    await renderProfile(createServices([{ ...NAPSUGAR, bio: null }]));

    expect(await screen.findByText('Még nem írt bemutatkozást.')).toBeTruthy();
  });

  it('az „Üzenet küldése” beszélgetést indít, és megnyitja', async () => {
    const services = createServices();
    const onConversationStarted = jest.fn();
    await renderProfile(services, 'host-1', onConversationStarted);

    await fireEvent.press(await screen.findByRole('button', { name: 'Üzenet küldése' }));

    await waitFor(() => {
      expect(onConversationStarted).toHaveBeenCalledWith('conversation-1');
    });
    expect(services.conversations.startDirect).toHaveBeenCalledWith('host-1');
  });

  it('másodszorra ugyanazt a beszélgetést nyitja meg (nem indít újat)', async () => {
    const services = createServices();
    const onConversationStarted = jest.fn();
    await renderProfile(services, 'host-1', onConversationStarted);
    const button = await screen.findByRole('button', { name: 'Üzenet küldése' });

    await fireEvent.press(button);
    await waitFor(() => {
      expect(onConversationStarted).toHaveBeenCalledTimes(1);
    });
    await fireEvent.press(button);
    await waitFor(() => {
      expect(onConversationStarted).toHaveBeenCalledTimes(2);
    });

    expect(onConversationStarted).toHaveBeenNthCalledWith(2, 'conversation-1');
  });

  it('a letiltott (vagy nem létező) hostnál megírja, hogy nem érhető el, és nincs gomb', async () => {
    await renderProfile(createServices([{ ...NAPSUGAR, isActive: false }]));

    expect(await screen.findByText('Ez a host most nem érhető el.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Üzenet küldése' })).toBeNull();
  });

  it('ha a hostot közben letiltották, a gomb megnyomása után ezt írja ki', async () => {
    const services = createServices();
    services.conversations.startDirect.mockRejectedValueOnce(
      new AppError('NOT_FOUND', 'host_not_found'),
    );
    const onConversationStarted = jest.fn();
    await renderProfile(services, 'host-1', onConversationStarted);

    await fireEvent.press(await screen.findByRole('button', { name: 'Üzenet küldése' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Ez a host most nem érhető el.');
    expect(onConversationStarted).not.toHaveBeenCalled();
  });

  it('hálózati hibánál az általános üzenetet írja ki', async () => {
    const services = createServices();
    services.conversations.startDirect.mockRejectedValueOnce(new AppError('NETWORK', 'offline'));
    await renderProfile(services);

    await fireEvent.press(await screen.findByRole('button', { name: 'Üzenet küldése' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/Nem érjük el a szervert/);
  });
});
