import { fireEvent, screen } from '@testing-library/react-native';

import { AppError } from '@/core/errors/AppError';
import { renderWithProviders } from '@/test-utils/renderWithProviders';

import { LoadState } from './LoadState';

describe('LoadState', () => {
  it('hiba nélkül töltésjelzőt mutat, gombot nem', async () => {
    await renderWithProviders(<LoadState onRetry={jest.fn()} />);

    expect(screen.queryByRole('button')).toBeNull();
  });

  it('hibánál érthető üzenet és „Újrapróbálás” gomb', async () => {
    const onRetry = jest.fn();
    await renderWithProviders(
      <LoadState error={new AppError('NETWORK', 'Nincs internet')} onRetry={onRetry} />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Nem érjük el a szervert. Ellenőrizd az internetkapcsolatot, és próbáld újra.',
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Újrapróbálás' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
