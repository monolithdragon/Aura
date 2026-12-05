import { useQueryClient } from '@tanstack/react-query';
import { act, waitFor } from '@testing-library/react-native';

import {
  createFakeServices,
  FAKE_TOTP_CODE,
  makeProfile,
  makeStaffAccount,
} from '@/test-utils/fakeServices';
import { renderHookWithProviders } from '@/test-utils/renderWithProviders';

import { useSession } from './SessionProvider';

/** A munkamenet és a teszt gyorsítótára (ugyanazt látja, mint az app). */
function useSessionAndCache() {
  return { ...useSession(), queryClient: useQueryClient() };
}

describe('SessionProvider', () => {
  it('induláskor betölti a mentett munkamenetet', async () => {
    const services = createFakeServices({ signedInAs: makeProfile({ id: 'user-1' }) });

    const { result } = await renderHookWithProviders(() => useSession(), { services });

    await waitFor(() => {
      expect(result.current.session).toEqual({ status: 'signedIn', userId: 'user-1', aal: 'aal1' });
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

    expect(result.current.session).toEqual({ status: 'signedIn', userId: 'user-1', aal: 'aal1' });
  });

  it('követi a be- és kijelentkezést', async () => {
    const services = createFakeServices();
    const { result } = await renderHookWithProviders(() => useSession(), { services });
    await waitFor(() => {
      expect(result.current.session.status).toBe('signedOut');
    });

    await act(() => services.auth.signInAnonymously());
    expect(result.current.session).toEqual({ status: 'signedIn', userId: 'anon-1', aal: 'aal1' });

    await act(() => services.auth.signOut());
    expect(result.current.session).toEqual({ status: 'signedOut' });
  });

  it('a 2FA után ugyanaz a felhasználó marad, de a belépés aal2 lesz', async () => {
    const services = createFakeServices({ staff: [makeStaffAccount()] });
    const { result } = await renderHookWithProviders(() => useSession(), { services });
    await act(() => services.auth.signInWithPassword('host@aura.test', 'jelszo-12345'));
    expect(result.current.session).toEqual({ status: 'signedIn', userId: 'host-1', aal: 'aal1' });

    await act(() => services.twoFactor.verify('factor-host-1', FAKE_TOTP_CODE));

    expect(result.current.session).toEqual({ status: 'signedIn', userId: 'host-1', aal: 'aal2' });
  });

  it('kijelentkezéskor törli a gyorsítótárat', async () => {
    const services = createFakeServices({ signedInAs: makeProfile({ id: 'user-1' }) });
    const { result } = await renderHookWithProviders(() => useSessionAndCache(), { services });
    await waitFor(() => {
      expect(result.current.session.status).toBe('signedIn');
    });
    result.current.queryClient.setQueryData(['titok'], 'az első felhasználó adata');

    await act(() => services.auth.signOut());

    expect(result.current.queryClient.getQueryData(['titok'])).toBeUndefined();
  });

  it('ha más lép be (az anonim helyett egy host), szintén törli', async () => {
    const services = createFakeServices({
      signedInAs: makeProfile({ id: 'user-1' }),
      staff: [makeStaffAccount()],
    });
    const { result } = await renderHookWithProviders(() => useSessionAndCache(), { services });
    await waitFor(() => {
      expect(result.current.session.status).toBe('signedIn');
    });
    result.current.queryClient.setQueryData(['titok'], 'az anonim felhasználó adata');

    await act(() => services.auth.signInWithPassword('host@aura.test', 'jelszo-12345'));

    expect(result.current.queryClient.getQueryData(['titok'])).toBeUndefined();
  });

  it('belépéskor (kijelentkezett állapotból) és 2FA után nem töröl', async () => {
    const services = createFakeServices({ staff: [makeStaffAccount()] });
    const { result } = await renderHookWithProviders(() => useSessionAndCache(), { services });
    await waitFor(() => {
      expect(result.current.session.status).toBe('signedOut');
    });
    result.current.queryClient.setQueryData(['marad'], 'adat');

    await act(() => services.auth.signInWithPassword('host@aura.test', 'jelszo-12345'));
    await act(() => services.twoFactor.verify('factor-host-1', FAKE_TOTP_CODE));

    expect(result.current.queryClient.getQueryData(['marad'])).toBe('adat');
  });
});
