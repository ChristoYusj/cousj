// TimeField (07 §5.2: a read-only AppTextField and the phone's own time picker; 05 M16): a button named by its
// label that shows the time, opens the native picker set to Asia/Beirut in 24 hours, and answers with the
// picked time as "HH:MM" in Beirut; an error is shown under it and read as its hint.
import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithI18n } from '../test/render';
import { expectTouchTarget } from '../test/touch-target';
import { TimeField } from './TimeField';

const START = new Date('2026-10-12T04:30:00Z'); // 07:30 in Beirut
const LEAVE = 'Leave at';
const ARRIVE = 'At CXA North Hill by';
const field = () => screen.getByRole('button', { name: LEAVE });
const picker = () => screen.queryByTestId('time-field-picker');
const openPicker = () => screen.getByTestId('time-field-picker');

describe('TimeField (07 §5.2)', () => {
  it('is a 48 dp button named by its label, showing the time', async () => {
    await renderWithI18n(
      <TimeField label={LEAVE} value="07:30" pickerStart={START} onChange={jest.fn()} />,
    );
    expect(field()).toBeOnTheScreen();
    expect(field()).toHaveAccessibilityValue({ text: '07:30' });
    expect(screen.getByDisplayValue('07:30')).toBeOnTheScreen();
    expectTouchTarget(field());
  });

  it('opens the picker only when pressed, in time mode, 24 hours, in Beirut, at the start given', async () => {
    await renderWithI18n(
      <TimeField label={LEAVE} value={null} pickerStart={START} onChange={jest.fn()} />,
    );
    expect(picker()).toBeNull();
    await fireEvent.press(field());
    expect(picker()).toHaveProp('mode', 'time');
    expect(picker()).toHaveProp('is24Hour', true);
    expect(picker()).toHaveProp('timeZoneName', 'Asia/Beirut');
    expect(picker()).toHaveProp('date', START.getTime());
  });

  it('answers with the picked time as HH:MM in Beirut', async () => {
    const onChange = jest.fn();
    await renderWithI18n(
      <TimeField label={LEAVE} value={null} pickerStart={START} onChange={onChange} />,
    );
    await fireEvent.press(field());
    const picked = Date.parse('2026-10-12T05:05:00Z'); // 08:05 in Beirut
    await fireEvent(openPicker(), 'change', { nativeEvent: { timestamp: picked, utcOffset: 180 } });
    expect(onChange).toHaveBeenCalledWith('08:05');
  });

  it('shows its error under it and reads it as the hint', async () => {
    const error = 'With 22 min of driving: 07:52 or later';
    await renderWithI18n(
      <TimeField
        label={ARRIVE}
        value="07:40"
        pickerStart={START}
        error={error}
        onChange={jest.fn()}
      />,
    );
    expect(screen.getByText(error)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: ARRIVE })).toHaveProp('accessibilityHint', error);
  });
});
