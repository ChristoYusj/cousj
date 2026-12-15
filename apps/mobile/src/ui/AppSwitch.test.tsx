// AppSwitch (B29; 05 M16's "Every week", S0-101): one row, its label and Paper's Switch, that a tap anywhere on it
// turns on or off. It reads as one switch named by its label, with its state; 48 dp high at least.
import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithI18n } from '../test/render';
import { expectTouchTarget } from '../test/touch-target';
import { AppSwitch } from './AppSwitch';

const row = () => screen.getByRole('switch', { name: 'Every week' });

describe('AppSwitch', () => {
  it('is one switch named by its label, with its state, at least 48 dp high', async () => {
    await renderWithI18n(<AppSwitch label="Every week" value={false} onChange={jest.fn()} />);
    expect(row()).not.toBeChecked();
    expect(screen.getByText('Every week')).toBeOnTheScreen();
    expectTouchTarget(row());
    await renderWithI18n(<AppSwitch label="Every week" value onChange={jest.fn()} />);
    expect(row()).toBeChecked();
  });

  it('asks for the other value on a tap, and nothing while disabled', async () => {
    const onChange = jest.fn();
    await renderWithI18n(<AppSwitch label="Every week" value={false} onChange={onChange} />);
    await fireEvent.press(row());
    expect(onChange).toHaveBeenCalledWith(true);
    await renderWithI18n(<AppSwitch label="Every week" value onChange={onChange} />);
    await fireEvent.press(row());
    expect(onChange).toHaveBeenLastCalledWith(false);
    await renderWithI18n(<AppSwitch label="Every week" value onChange={onChange} disabled />);
    expect(row()).toBeDisabled();
    await fireEvent.press(row());
    expect(onChange).toHaveBeenCalledTimes(2);
  });
});
