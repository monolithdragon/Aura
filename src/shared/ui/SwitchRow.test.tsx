import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithProviders } from '@/test-utils/renderWithProviders';

import { SwitchRow } from './SwitchRow';

describe('SwitchRow', () => {
  it('a kapcsoló a nevével érhető el, és jelzi az állapotát', async () => {
    await renderWithProviders(
      <SwitchRow label="Értesítések" description="Új üzenetnél" value onValueChange={jest.fn()} />,
    );

    expect(screen.getByRole('switch', { name: 'Értesítések' })).toBeChecked();
    expect(screen.getByText('Új üzenetnél')).toBeTruthy();
  });

  it('átkapcsoláskor az új értéket adja tovább', async () => {
    const onValueChange = jest.fn();
    await renderWithProviders(
      <SwitchRow label="Értesítések" value={false} onValueChange={onValueChange} />,
    );

    await fireEvent(screen.getByRole('switch', { name: 'Értesítések' }), 'valueChange', true);

    expect(onValueChange).toHaveBeenCalledWith(true);
  });
});
