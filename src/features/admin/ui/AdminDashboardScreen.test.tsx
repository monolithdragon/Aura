import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithProviders } from '@/test-utils/renderWithProviders';

import { AdminDashboardScreen } from './AdminDashboardScreen';
import type { DashboardSection } from './DashboardSection';

/** Egy kitalált szekció: a dashboard bármilyen kapott szekciót megjelenít. */
function makeSection(id: string, title: string): DashboardSection {
  return {
    id,
    href: '/',
    icon: '🧪',
    title: () => title,
    description: () => `${title} leírása`,
  };
}

const first = makeSection('first', 'Első szekció');
const second = makeSection('second', 'Második szekció');
const third = makeSection('third', 'Harmadik szekció');

describe('AdminDashboardScreen', () => {
  it('a kapott szekciókat mutatja, a kapott sorrendben', async () => {
    await renderWithProviders(
      <AdminDashboardScreen sections={[second, first, third]} onOpenSection={jest.fn()} />,
    );

    const names = screen.getAllByRole('button').map((button) => button.props.accessibilityLabel);
    expect(names).toEqual(['Második szekció', 'Első szekció', 'Harmadik szekció']);
    expect(screen.getByText('Második szekció leírása')).toBeTruthy();
  });

  it('egy szekció megnyomása azt a szekciót nyitja meg', async () => {
    const onOpenSection = jest.fn();
    await renderWithProviders(
      <AdminDashboardScreen sections={[first, second]} onOpenSection={onOpenSection} />,
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Második szekció' }));

    expect(onOpenSection).toHaveBeenCalledWith(second);
  });
});
