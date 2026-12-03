import { getInitials, pickAvatarColorIndex } from './avatarUtils';

describe('getInitials', () => {
  it('két vagy több szónál az első és az utolsó szó kezdőbetűje', () => {
    expect(getInitials('Csendes Bagoly')).toBe('CB');
    expect(getInitials('csendes kis bagoly')).toBe('CB');
  });

  it('egy szónál egy betű, ékezettel együtt nagybetűsítve', () => {
    expect(getInitials('őszike')).toBe('Ő');
  });

  it('üres névnél kérdőjel, emojinál nem vágja ketté a karaktert', () => {
    expect(getInitials('   ')).toBe('?');
    expect(getInitials('🦉 Bagoly')).toBe('🦉B');
  });
});

describe('pickAvatarColorIndex', () => {
  it('ugyanarra a névre mindig ugyanazt adja, kis- és nagybetűtől függetlenül', () => {
    expect(pickAvatarColorIndex('Csendes Bagoly', 6)).toBe(
      pickAvatarColorIndex('csendes bagoly', 6),
    );
  });

  it('mindig a megengedett tartományban marad', () => {
    for (const name of ['a', 'Aura', 'Mosolygó Napraforgó', '🦉', 'x'.repeat(200)]) {
      const index = pickAvatarColorIndex(name, 6);
      expect(index).toBeGreaterThanOrEqual(0);
      expect(index).toBeLessThan(6);
    }
    expect(pickAvatarColorIndex('Aura', 0)).toBe(0);
  });
});
