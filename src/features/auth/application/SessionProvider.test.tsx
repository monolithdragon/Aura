import { act, waitFor } from '@testing-library/react-native';

import { createFakeServices, makeProfile } from '@/test-utils/fakeServices';
import { renderHookWithProviders } from '@/test-utils/renderWithProviders';

import { useSession } from './SessionProvider';

describe('SessionProvider', () => {
  it('induláskor betölti a mentett munkamenetet', async () => {
    const services = createFakeServices({ signedInAs: makeProfile({ id: 'user-1' }) });

    const { result } = await renderHookWithProviders(() => useSession(), { services });

    await waitFor(() => {
      expect(result.current.session).toEqual({ status: 'signedIn', userId: 'user-1' });
    });
  });

  it('mentett munkamenet nélkül: kijelentkezett állapot', async () => {
    const { result } = await renderHookWithProviders(() => useSession());

    await waitFor(() => {
      expect(result.current.session).toEqual({ status: 'signedOut' });
    });
  });

  it('elérhetetlen szervernél nem jelentkeztet ki, és újrapróbálható', async () => {
    const services = createFakeServices({ signedInAs: makeProfile({ id: 'user-1' }) });
    services.auth.restoreSession.mockResolvedValueOnce({ status: 'unreachable' });

    const { result } = await renderHookWithProviders(() => useSession(), { services });
    await waitFor(() => {
      expect(result.current.session).toEqual({ status: 'unreachable' });
    });

    await act(() => result.current.retry());

    expect(result.current.session).toEqual({ status: 'signedIn', userId: 'user-1' });
  });

  it('követi a be- és kijelentkezést', async () => {
    const services = createFakeServices();
    const { result } = await renderHookWithProviders(() => useSession(), { services });
    await waitFor(() => {
      expect(result.current.session.status).toBe('signedOut');
    });

    await act(() => services.auth.signInAnonymously());
    expect(result.current.session).toEqual({ status: 'signedIn', userId: 'anon-1' });

    await act(() => services.auth.signOut());
    expect(result.current.session).toEqual({ status: 'signedOut' });
  });
});
