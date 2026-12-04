import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithProviders } from '@/test-utils/renderWithProviders';

import { RadioList } from './RadioList';

const OPTIONS = [
  { value: 'small', label: 'Kicsi' },
  { value: 'large', label: 'Nagy', description: 'Jobban olvasható' },
] as const;

describe('RadioList', () => {
  it('a kiválasztott sort bejelöltnek jelzi a képernyőolvasónak', async () => {
    await renderWithProviders(
      <RadioList accessibilityLabel="Méret" options={OPTIONS} value="small" onChange={jest.fn()} />,
    );

    expect(screen.getByRole('radio', { name: 'Kicsi' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Nagy, Jobban olvasható' })).not.toBeChecked();
  });

  it('a sor megérintésekor a sor értékét adja vissza', async () => {
    const onChange = jest.fn();
    await renderWithProviders(
      <RadioList accessibilityLabel="Méret" options={OPTIONS} value="small" onChange={onChange} />,
    );

    // A leírásra koppintva is működik: az egész sor megérinthető
    await fireEvent.press(screen.getByText('Jobban olvasható'));

    expect(onChange).toHaveBeenCalledWith('large');
  });
});
