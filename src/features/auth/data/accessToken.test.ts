import { makeAccessToken } from '@/test-utils/accessToken';

import { readAssuranceLevel } from './accessToken';

describe('readAssuranceLevel', () => {
  it('2FA-val: aal2', () => {
    expect(readAssuranceLevel(makeAccessToken({ sub: 'user-1', aal: 'aal2' }))).toBe('aal2');
  });

  it('jelszóval vagy anonim módon: aal1', () => {
    expect(readAssuranceLevel(makeAccessToken({ sub: 'user-1', aal: 'aal1' }))).toBe('aal1');
  });

  it('ékezetes e-mail-címmel is (több bájtos betűk a tartalomban)', () => {
    const token = makeAccessToken({ email: 'józsef.ő@példa.hu', aal: 'aal2' });
    expect(readAssuranceLevel(token)).toBe('aal2');
  });

  it('a kitöltés (=) nélküli, bármilyen hosszú tartalmat is olvassa', () => {
    for (const sub of ['a', 'ab', 'abc', 'abcd']) {
      expect(readAssuranceLevel(makeAccessToken({ sub, aal: 'aal2' }))).toBe('aal2');
    }
  });

  it('hiányzó mezőnél vagy hibás jegynél: aal1 (kétség esetén a gyengébb)', () => {
    expect(readAssuranceLevel(makeAccessToken({ sub: 'user-1' }))).toBe('aal1');
    expect(readAssuranceLevel('ez-nem-jwt')).toBe('aal1');
    expect(readAssuranceLevel('a.!!!.c')).toBe('aal1');
  });
});
