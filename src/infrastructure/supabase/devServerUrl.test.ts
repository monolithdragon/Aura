import { resolveDevServerUrl } from './devServerUrl';

const LOCAL_URL = 'http://127.0.0.1:54321';

describe('resolveDevServerUrl', () => {
  it('a 127.0.0.1-et a Metro szerver IP-címére cseréli (a port marad)', () => {
    expect(resolveDevServerUrl(LOCAL_URL, '192.168.1.23:8081')).toBe('http://192.168.1.23:54321');
  });

  it('a localhost-ot is lecseréli', () => {
    expect(resolveDevServerUrl('http://localhost:54321', '10.0.0.5:8081')).toBe(
      'http://10.0.0.5:54321',
    );
  });

  it('a felhős címhez nem nyúl', () => {
    const cloudUrl = 'https://abcdefgh.supabase.co';
    expect(resolveDevServerUrl(cloudUrl, '192.168.1.23:8081')).toBe(cloudUrl);
  });

  it('ha nincs Metro cím (pl. éles build), nem változtat', () => {
    expect(resolveDevServerUrl(LOCAL_URL, undefined)).toBe(LOCAL_URL);
  });

  it('tunnel módban (nem IP-cím) nem változtat', () => {
    expect(resolveDevServerUrl(LOCAL_URL, 'abc-anonymous-8081.exp.direct')).toBe(LOCAL_URL);
  });
});
