import { screen } from '@testing-library/react-native';

import type { Conversation } from '@/features/chat/domain/Conversation';
import { createFakeServices, makeProfile } from '@/test-utils/fakeServices';
import { renderWithProviders } from '@/test-utils/renderWithProviders';

import { ConversationScreen } from './ConversationScreen';

const BAGOLY = makeProfile({ id: 'user-1', displayName: 'Csendes Bagoly' });
const NAPSUGAR = makeProfile({ id: 'host-1', role: 'host', displayName: 'Napsugár' });

/** Csendes Bagoly és Napsugár beszélgetése. */
const CONVERSATION: Conversation = {
  id: 'conversation-1',
  type: 'direct',
  hostId: 'host-1',
  anonymousId: 'user-1',
  createdAt: '2026-12-06T15:00:00Z',
};

describe('ConversationScreen', () => {
  it('az anonim felhasználó a host nevét látja', async () => {
    const services = createFakeServices({
      signedInAs: BAGOLY,
      otherProfiles: [NAPSUGAR],
      conversations: [CONVERSATION],
    });
    await renderWithProviders(<ConversationScreen conversationId="conversation-1" />, {
      services,
    });

    expect(await screen.findByText('Napsugár')).toBeTruthy();
    expect(
      screen.getByText('Itt fogtok beszélgetni. Az üzenetküldés hamarosan érkezik.'),
    ).toBeTruthy();
  });

  it('a host (2FA-val) annak a nevét látja, aki írt neki', async () => {
    const services = createFakeServices({
      signedInAs: NAPSUGAR,
      aal: 'aal2',
      otherProfiles: [BAGOLY],
      conversations: [CONVERSATION],
    });
    await renderWithProviders(<ConversationScreen conversationId="conversation-1" />, {
      services,
    });

    expect(await screen.findByText('Csendes Bagoly')).toBeTruthy();
  });

  it('más beszélgetését nem nyithatja meg (pl. egy mélylinkből)', async () => {
    const services = createFakeServices({
      signedInAs: makeProfile({ id: 'user-2', displayName: 'Bátor Fenyő' }),
      otherProfiles: [BAGOLY, NAPSUGAR],
      conversations: [CONVERSATION],
    });
    await renderWithProviders(<ConversationScreen conversationId="conversation-1" />, {
      services,
    });

    expect(await screen.findByText('Ez a beszélgetés nem érhető el.')).toBeTruthy();
    expect(screen.queryByText('Napsugár')).toBeNull();
  });
});
