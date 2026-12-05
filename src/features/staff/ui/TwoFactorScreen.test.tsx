import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Linking } from 'react-native';

import { createFakeServices, FAKE_TOTP_CODE, makeStaffAccount } from '@/test-utils/fakeServices';
import { renderWithProviders } from '@/test-utils/renderWithProviders';

import { TwoFactorScreen } from './TwoFactorScreen';

const codeField = () => screen.getByLabelText('6 jegyű kód');
const pressVerify = () => fireEvent.press(screen.getByRole('button', { name: 'Ellenőrzés' }));

/** Egy munkatárs, aki jelszóval már belépett (aal1). */
function signedInHost({ twoFactor = false } = {}) {
  const account = makeStaffAccount({ twoFactor });
  return createFakeServices({ signedInAs: account.profile, aal: 'aal1', staff: [account] });
}

describe('TwoFactorScreen', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('első belépéskor: beállítás, a kulccsal és a hitelesítő app linkjével', async () => {
    const services = signedInHost();
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await renderWithProviders(<TwoFactorScreen />, { services });

    await fireEvent.press(await screen.findByRole('button', { name: 'Beállítás indítása' }));

    // A kulcs négyes csoportokban, kézzel is begépelhető
    expect(await screen.findByText('JBSW Y3DP EHPK 3PXP JBSW Y3DP EHPK 3PXP')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Megnyitás a hitelesítő appban' }));
    expect(openURL).toHaveBeenCalledWith(expect.stringMatching(/^otpauth:\/\/totp\/Aura:/));
  });

  it('ha nincs hitelesítő app, ami megnyitná a linket, a kézi kulcsra irányít', async () => {
    const services = signedInHost();
    jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('No app'));
    await renderWithProviders(<TwoFactorScreen />, { services });
    await fireEvent.press(await screen.findByRole('button', { name: 'Beállítás indítása' }));

    await fireEvent.press(
      await screen.findByRole('button', { name: 'Megnyitás a hitelesítő appban' }),
    );

    expect(await screen.findByText(/Nem találtunk hitelesítő appot/)).toBeTruthy();
  });

  it('a beállítás végén a helyes kód igazolja az appot', async () => {
    const services = signedInHost();
    await renderWithProviders(<TwoFactorScreen />, { services });
    await fireEvent.press(await screen.findByRole('button', { name: 'Beállítás indítása' }));

    await fireEvent.changeText(await screen.findByLabelText('6 jegyű kód'), FAKE_TOTP_CODE);
    await pressVerify();

    await waitFor(() => {
      expect(services.twoFactor.verify).toHaveBeenCalledWith('factor-host-1', FAKE_TOTP_CODE);
    });
  });

  it('ha már van hitelesítő app: csak a kódot kéri', async () => {
    const services = signedInHost({ twoFactor: true });
    await renderWithProviders(<TwoFactorScreen />, { services });

    expect(await screen.findByText('Írd be a hitelesítő appod 6 jegyű kódját.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Beállítás indítása' })).toBeNull();
    expect(services.twoFactor.startEnrollment).not.toHaveBeenCalled();
  });

  it('a nem 6 számjegyű kódot be sem küldi, a hibás kódnál szól, és üríti a mezőt', async () => {
    const services = signedInHost({ twoFactor: true });
    await renderWithProviders(<TwoFactorScreen />, { services });

    await fireEvent.changeText(await screen.findByLabelText('6 jegyű kód'), '12345');
    await pressVerify();
    expect(screen.getByText('A kód 6 számjegyből áll.')).toBeTruthy();
    expect(services.twoFactor.verify).not.toHaveBeenCalled();

    await fireEvent.changeText(codeField(), '000 000');
    await pressVerify();
    expect(await screen.findByText(/Hibás kód/)).toBeTruthy();
    expect(services.twoFactor.verify).toHaveBeenCalledWith('factor-host-1', '000000');
    expect(codeField()).toHaveDisplayValue('');
  });

  it('innen ki is lehet jelentkezni', async () => {
    const services = signedInHost();
    await renderWithProviders(<TwoFactorScreen />, { services });

    await fireEvent.press(await screen.findByRole('button', { name: 'Kijelentkezés' }));

    expect(services.auth.signOut).toHaveBeenCalledTimes(1);
  });
});
