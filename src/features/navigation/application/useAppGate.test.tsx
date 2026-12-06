import { act, waitFor } from '@testing-library/react-native';

import { AppError } from '@/core/errors/AppError';
import { MAINTENANCE_CHECK_INTERVAL_MS } from '@/features/app-settings/application/appSettingsQueries';
import { useMyProfile } from '@/features/profile/application/profileQueries';
import type { Profile } from '@/features/profile/domain/Profile';
import {
  createFakeServices,
  FAKE_TOTP_CODE,
  makeProfile,
  makeStaffAccount,
} from '@/test-utils/fakeServices';
import { renderHookWithProviders } from '@/test-utils/renderWithProviders';

import { type AppGate, useAppGate } from './useAppGate';

/** Megnyomja az „Újrapróbálás”-t (csak `error` állapotban van ilyen). */
async function retry(gate: AppGate) {
  if (gate.status !== 'error') {
    throw new Error(`error állapotot vártunk, de ez jött: ${gate.status}`);
  }
  await act(() => gate.retry());
}

describe('useAppGate', () => {
  it('fiók nélkül: onboarding', async () => {
    const { result } = await renderHookWithProviders(() => useAppGate());

    await waitFor(() => {
      expect(result.current.status).toBe('onboarding');
    });
  });

  it('van fiók és név: ready', async () => {
    const services = createFakeServices({ signedInAs: makeProfile() });

    const { result } = await renderHookWithProviders(() => useAppGate(), { services });

    await waitFor(() => {
      expect(result.current.status).toBe('ready');
    });
  });

  it('van fiók, de még nincs neve: onboarding (új fiók nélkül)', async () => {
    const services = createFakeServices({ signedInAs: makeProfile({ displayName: null }) });

    const { result } = await renderHookWithProviders(() => useAppGate(), { services });

    await waitFor(() => {
      expect(result.current.status).toBe('onboarding');
    });
    expect(services.auth.signInAnonymously).not.toHaveBeenCalled();
  });

  it('elérhetetlen szerver mentett fiókkal: hiba, majd újrapróbálás után ready', async () => {
    const services = createFakeServices({ signedInAs: makeProfile() });
    services.auth.restoreSession.mockResolvedValueOnce({ status: 'unreachable' });

    const { result } = await renderHookWithProviders(() => useAppGate(), { services });
    await waitFor(() => {
      expect(result.current.status).toBe('error');
    });

    await retry(result.current);

    await waitFor(() => {
      expect(result.current.status).toBe('ready');
    });
  });

  it('a profil nem tölthető be: hiba, majd újrapróbálás után ready', async () => {
    const services = createFakeServices({ signedInAs: makeProfile() });
    services.profiles.getProfile.mockRejectedValueOnce(new AppError('NETWORK', 'Nincs internet'));

    const { result } = await renderHookWithProviders(() => useAppGate(), { services });
    await waitFor(() => {
      expect(result.current.status).toBe('error');
    });

    await retry(result.current);

    await waitFor(() => {
      expect(result.current.status).toBe('ready');
    });
  });

  it('újrapróbálás közben is a hibaképernyő marad (nem villan fel az onboarding)', async () => {
    const services = createFakeServices({ signedInAs: makeProfile() });
    services.profiles.getProfile.mockRejectedValueOnce(new AppError('NETWORK', 'Nincs internet'));
    // A kapuőr mellett a profil lekérésének állapotát is figyeljük (ugyanazt a lekérdezést látják)
    const { result } = await renderHookWithProviders(
      () => ({ gate: useAppGate(), profile: useMyProfile() }),
      { services },
    );
    await waitFor(() => {
      expect(result.current.gate.status).toBe('error');
    });

    // A második lekérés addig „lóg”, amíg a teszt el nem engedi (mint egy lassú hálózat)
    let finishLoading: (profile: Profile) => void = () => {};
    services.profiles.getProfile.mockImplementationOnce(
      () => new Promise((resolve) => (finishLoading = resolve)),
    );
    const gate = result.current.gate;
    if (gate.status !== 'error') {
      throw new Error('error állapotot vártunk');
    }
    // Elindítjuk az újrapróbálást, de nem várjuk meg (a lekérés most „lóg”)
    let retrying: Promise<unknown> = Promise.resolve();
    await act(async () => {
      retrying = gate.retry();
    });

    // Amíg a lekérés fut, végig a hibaképernyő látszik
    await waitFor(() => {
      expect(result.current.profile.isFetching).toBe(true);
    });
    expect(result.current.gate.status).toBe('error');

    await act(async () => {
      finishLoading(makeProfile());
      await retrying;
    });
    await waitFor(() => {
      expect(result.current.gate.status).toBe('ready');
    });
  });

  it('munkatárs jelszóval, de még 2FA nélkül: twoFactor', async () => {
    const services = createFakeServices({ signedInAs: makeProfile({ role: 'host' }), aal: 'aal1' });

    const { result } = await renderHookWithProviders(() => useAppGate(), { services });

    await waitFor(() => {
      expect(result.current.status).toBe('twoFactor');
    });
  });

  it('munkatárs 2FA-val: staff, a szerepkörével, név nélkül is (nem kerül az onboardingra)', async () => {
    const services = createFakeServices({
      signedInAs: makeProfile({ role: 'admin', displayName: null }),
      aal: 'aal2',
    });

    const { result } = await renderHookWithProviders(() => useAppGate(), { services });

    await waitFor(() => {
      expect(result.current).toEqual({ status: 'staff', role: 'admin' });
    });
  });

  it('a helyes 2FA kód után azonnal staff', async () => {
    const services = createFakeServices({ staff: [makeStaffAccount()] });
    const { result } = await renderHookWithProviders(() => useAppGate(), { services });
    await act(() => services.auth.signInWithPassword('host@aura.test', 'jelszo-12345'));
    await waitFor(() => {
      expect(result.current.status).toBe('twoFactor');
    });

    await act(() => services.twoFactor.verify('factor-host-1', FAKE_TOTP_CODE));

    expect(result.current.status).toBe('staff');
  });

  it('karbantartás alatt az anonim felhasználó: maintenance', async () => {
    const services = createFakeServices({ signedInAs: makeProfile(), maintenanceMode: true });

    const { result } = await renderHookWithProviders(() => useAppGate(), { services });

    await waitFor(() => {
      expect(result.current.status).toBe('maintenance');
    });
  });

  it('karbantartás alatt a munkatárs továbbra is bejut (így az admin ki is tudja kapcsolni)', async () => {
    const services = createFakeServices({
      signedInAs: makeProfile({ role: 'admin' }),
      aal: 'aal2',
      maintenanceMode: true,
    });

    const { result } = await renderHookWithProviders(() => useAppGate(), { services });

    await waitFor(() => {
      expect(result.current).toEqual({ status: 'staff', role: 'admin' });
    });
  });

  it('ha a beállítások nem tölthetők be, nem akad el: jön az app', async () => {
    const services = createFakeServices({ signedInAs: makeProfile() });
    services.appSettings.get.mockRejectedValueOnce(new AppError('NETWORK', 'Nincs internet'));

    const { result } = await renderHookWithProviders(() => useAppGate(), { services });

    await waitFor(() => {
      expect(result.current.status).toBe('ready');
    });
  });

  it('a karbantartás végén magától visszaáll (félpercenként megnézi)', async () => {
    jest.useFakeTimers();
    try {
      const services = createFakeServices({ signedInAs: makeProfile() });
      // Az első lekéréskor még karbantartás van, utána már nincs
      services.appSettings.get.mockResolvedValueOnce({
        maintenanceMode: true,
        updatedAt: '2026-12-05T12:00:00Z',
      });
      const { result } = await renderHookWithProviders(() => useAppGate(), { services });
      await waitFor(() => {
        expect(result.current.status).toBe('maintenance');
      });

      // Eltelik fél perc
      await act(() => jest.advanceTimersByTimeAsync(MAINTENANCE_CHECK_INTERVAL_MS));

      await waitFor(() => {
        expect(result.current.status).toBe('ready');
      });
    } finally {
      jest.useRealTimers();
    }
  });

  it('az admin letiltotta a munkatársat: kijelentkezik, és onboarding jön', async () => {
    const services = createFakeServices({
      signedInAs: makeProfile({ role: 'host', displayName: 'Napsugár', isActive: false }),
      aal: 'aal2',
    });

    const { result } = await renderHookWithProviders(() => useAppGate(), { services });

    await waitFor(() => {
      expect(result.current.status).toBe('onboarding');
    });
    expect(services.auth.signOut).toHaveBeenCalledTimes(1);
  });

  it('a szerveren már nincs meg a fiók (pl. db reset után): kijelentkezik, és onboarding jön', async () => {
    const services = createFakeServices({ signedInAs: makeProfile() });
    services.profiles.getProfile.mockResolvedValueOnce(null);

    const { result } = await renderHookWithProviders(() => useAppGate(), { services });

    await waitFor(() => {
      expect(result.current.status).toBe('onboarding');
    });
    expect(services.auth.signOut).toHaveBeenCalledTimes(1);
  });
});
