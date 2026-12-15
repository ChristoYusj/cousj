// M19, the seats step (05 M19, S0-102; the S7-Seats board): "Offer a ride", "2 of 3", the Seats row with the
// SeatStepper (1 to 4, the form's 3 by default) and Next. The car, the cost share and instant booking come
// with B57, B71 and B90, so without them the page holds the seats row alone.
import { fireEvent, screen } from '@testing-library/react-native';
import { useReducer } from 'react';
import { renderWithI18n } from '../../../test/render';
import { initialPublishForm, publishFormReducer } from '../form';
import { PublishSeatsScreen } from '../screens/PublishSeatsScreen';

const NOW = new Date('2026-10-12T06:41:00Z');
const handlers = { onBack: jest.fn(), onNext: jest.fn() };

function Screen() {
  const [form, dispatch] = useReducer(publishFormReducer, initialPublishForm(NOW, 'id-CXA'));
  return <PublishSeatsScreen form={form} dispatch={dispatch} {...handlers} />;
}
const seats = () => screen.getByRole('adjustable', { name: 'Seats' });

describe('PublishSeatsScreen (M19)', () => {
  beforeEach(() => Object.values(handlers).forEach((handler) => handler.mockClear()));

  it('has the top bar with "2 of 3" and goes back', async () => {
    await renderWithI18n(<Screen />);
    expect(screen.getByRole('header', { name: 'Offer a ride' })).toBeOnTheScreen();
    expect(screen.getByText('2 of 3')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(handlers.onBack).toHaveBeenCalledTimes(1);
  });

  it('shows the Seats row at 3 and changes it with the stepper', async () => {
    await renderWithI18n(<Screen />);
    // The row's word is the stepper's name, so the screen reader hears it once, from the stepper.
    expect(screen.getByText('Seats', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.queryByText('Seats')).toBeNull();
    expect(seats()).toHaveAccessibilityValue({ text: '3 seats' });
    await fireEvent.press(screen.getByRole('button', { name: 'One seat more' }));
    expect(seats()).toHaveAccessibilityValue({ text: '4 seats' });
    await fireEvent.press(screen.getByRole('button', { name: 'One seat fewer' }));
    await fireEvent.press(screen.getByRole('button', { name: 'One seat fewer' }));
    expect(seats()).toHaveAccessibilityValue({ text: '2 seats' });
  });

  it('holds no car, cost share or instant booking row before their steps', async () => {
    await renderWithI18n(<Screen />);
    expect(screen.queryByText(/per seat|Instant booking|car/i)).toBeNull();
  });

  it('goes on with Next', async () => {
    await renderWithI18n(<Screen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Next' }));
    expect(handlers.onNext).toHaveBeenCalledTimes(1);
  });
});
