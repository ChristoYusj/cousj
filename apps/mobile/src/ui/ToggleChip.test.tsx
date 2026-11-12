// ToggleChip (05 §4.6; 07 §5.7): a chip that is on or off, with checkbox semantics: read as a checkbox,
// checked or not. Its label wraps and is never cut; its target is 48 dp.
import { tokens } from '@cousj/design-tokens';
import { fireEvent, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { renderWithI18n } from '../test/render';
import { expectTouchTarget } from '../test/touch-target';
import { ToggleChip } from './ToggleChip';

const LABEL = 'Tomorrow';
const { sys } = tokens.color;

function Chip({ initial = false, label = LABEL }: { initial?: boolean; label?: string }) {
  const [checked, setChecked] = useState(initial);
  return <ToggleChip label={label} checked={checked} onChange={setChecked} />;
}

const chip = (name = LABEL) => screen.getByRole('checkbox', { name });
const check = () => screen.queryByTestId('toggle-chip-check', { includeHiddenElements: true });

describe('ToggleChip (05 §4.6)', () => {
  it('is a checkbox named by its label, not checked, outlined, 48 dp', async () => {
    await renderWithI18n(<Chip />);
    expect(chip()).not.toBeChecked();
    expectTouchTarget(chip());
    expect(check()).toBeNull();
    expect(screen.getByTestId('toggle-chip')).toHaveStyle({
      borderWidth: 1,
      borderColor: sys.outline,
      borderRadius: tokens.radius.full,
    });
    expect(screen.getByText(LABEL)).toHaveStyle({ color: sys.onSurfaceVariant });
  });

  it('toggles on a press: checked, the check shown, in the selected tint', async () => {
    await renderWithI18n(<Chip />);
    await fireEvent.press(chip());
    expect(chip()).toBeChecked();
    expect(check()).toBeTruthy();
    expect(screen.getByTestId('toggle-chip')).toHaveStyle({
      backgroundColor: sys.secondaryContainer,
      borderColor: sys.secondaryContainer,
    });
    expect(screen.getByText(LABEL)).toHaveStyle({ color: sys.onSecondaryContainer });
    await fireEvent.press(chip());
    expect(chip()).not.toBeChecked();
  });

  it('starts checked when asked', async () => {
    await renderWithI18n(<Chip initial />);
    expect(chip()).toBeChecked();
  });

  it('is disabled when asked, and ignores a press', async () => {
    const onChange = jest.fn();
    await renderWithI18n(<ToggleChip label={LABEL} checked={false} onChange={onChange} disabled />);
    expect(chip()).toBeDisabled();
    await fireEvent.press(chip());
    expect(onChange).not.toHaveBeenCalled();
  });

  it('wraps a long label and never cuts it', async () => {
    const long = 'Every weekday except the days the campus is closed';
    await renderWithI18n(<Chip label={long} />);
    expect(screen.getByText(long).props.numberOfLines).toBeUndefined();
    expect(chip(long)).toBeOnTheScreen();
  });

  it('draws its label in the chip role', async () => {
    await renderWithI18n(<Chip />);
    expect(screen.getByText(LABEL)).toHaveStyle({ fontSize: tokens.font.role.chip.ios.fontSize });
  });
});
