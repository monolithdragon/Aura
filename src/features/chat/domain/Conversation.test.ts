import { type Conversation, partnerIdOf } from './Conversation';

const conversation: Conversation = {
  id: 'conv-1',
  type: 'direct',
  hostId: 'host-1',
  anonymousId: 'user-1',
  createdAt: '2026-12-06T15:00:00Z',
};

describe('partnerIdOf', () => {
  it('az anonim felhasználó beszélgetőtársa a host', () => {
    expect(partnerIdOf(conversation, 'user-1')).toBe('host-1');
  });

  it('a host beszélgetőtársa az anonim felhasználó', () => {
    expect(partnerIdOf(conversation, 'host-1')).toBe('user-1');
  });
});
