// AttestationItem (07 §5.2, S0-68): Paper's Checkbox.Item, a full-width 56 dp row with the statement as its
// label, unchecked by default, in Paper's Android form on both phones (its iOS box is invisible while
// unchecked).
import { tokens } from '@cousj/design-tokens';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { fireEvent, screen } from '@testing-library/react-native';
import { useState } from 'react';
import type { TestInstance } from 'test-renderer';
import { renderWithI18n } from '../test/render';
import { expectTouchTarget, touchTarget } from '../test/touch-target';
import { AttestationItem } from './AttestationItem';

const STATEMENT = 'I am 18 or older';

function Item({ label = STATEMENT }: { label?: string }) {
  const [checked, setChecked] = useState(false);
  return <AttestationItem label={label} checked={checked} onChange={setChecked} />;
}

const item = (name = STATEMENT) => screen.getByRole('checkbox', { name });
/** The row Paper draws inside the checkbox: the box that holds the label and the tick box. */
const rowOf = (control: TestInstance) => control.children[0] as TestInstance;
/** A Material Design Icons glyph as the icon font draws it. */
const glyph = (name: string) =>
  String.fromCodePoint((MaterialCommunityIcons.glyphMap as Record<string, number>)[name] ?? 0);

describe('AttestationItem (07 §5.2)', () => {
  it('is a checkbox named by its statement, unchecked by default', async () => {
    await renderWithI18n(<Item />);
    expect(item()).not.toBeChecked();
  });

  it('is a row of at least 56 dp (layout.listRowOneLine), so its target passes 48', async () => {
    await renderWithI18n(<Item />);
    expectTouchTarget(item());
    expect(touchTarget(item()).height).toBeGreaterThanOrEqual(tokens.layout.listRowOneLine);
  });

  it('checks and unchecks on a press', async () => {
    await renderWithI18n(<Item />);
    await fireEvent.press(item());
    expect(item()).toBeChecked();
    await fireEvent.press(item());
    expect(item()).not.toBeChecked();
  });

  it("draws Paper's Android box on iOS too: an empty box, visible while unchecked (S0-68)", async () => {
    await renderWithI18n(<Item />);
    // CheckboxAndroid's empty box; CheckboxIOS would draw its tick at opacity 0 instead.
    expect(
      screen.getByText(glyph('checkbox-blank-outline'), { includeHiddenElements: true }),
    ).toBeTruthy();
    expect(screen.queryByText(glyph('check'), { includeHiddenElements: true })).toBeNull();
    await fireEvent.press(item());
    expect(
      screen.getByText(glyph('checkbox-marked'), { includeHiddenElements: true }),
    ).toBeTruthy();
  });

  it('wraps a long statement and lets the OS text size grow it without a cap (07 §3.3)', async () => {
    const long =
      'I hold a valid driving licence and the car I drive is insured for carrying passengers';
    await renderWithI18n(<Item label={long} />);
    const label = screen.getByText(long, { includeHiddenElements: true });
    expect(label.props.numberOfLines).toBeUndefined();
    expect(label).toHaveProp('maxFontSizeMultiplier', 0);
    expect(item(long)).toBeOnTheScreen();
  });

  it('is disabled when asked', async () => {
    const onChange = jest.fn();
    await renderWithI18n(
      <AttestationItem label={STATEMENT} checked={false} onChange={onChange} disabled />,
    );
    expect(item()).toBeDisabled();
    await fireEvent.press(item());
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('AttestationItem, dense (05 M06 and M08; S0-78, S0-79)', () => {
  const DENSE = tokens.space['7'] + tokens.space['1']; // the 36 dp row: there is no size token for it

  it('is a row of 36 dp with no padding above and below, so two rows sit close together', async () => {
    await renderWithI18n(
      <AttestationItem label={STATEMENT} checked={false} onChange={jest.fn()} dense />,
    );
    expect(DENSE).toBe(36);
    expect(rowOf(item())).toHaveStyle({
      minHeight: DENSE,
      paddingVertical: 0,
    });
  });

  it('draws the box first, then the label, as the M06 and M08 boards do', async () => {
    await renderWithI18n(
      <AttestationItem label={STATEMENT} checked={false} onChange={jest.fn()} dense />,
    );
    const row = rowOf(item());
    const label = screen.getByTestId('attestation-item-text', { includeHiddenElements: true });
    expect(row.children).toHaveLength(2);
    expect(row.children[1]).toBe(label);
    // Paper aligns a leading box's label to the right; ours follows the reading direction.
    expect(label).toHaveStyle({ textAlign: 'auto', marginStart: tokens.space['1'] });
  });

  it('without dense keeps the box at the end of the row', async () => {
    await renderWithI18n(<Item />);
    const label = screen.getByTestId('attestation-item-text', { includeHiddenElements: true });
    expect(rowOf(item()).children[0]).toBe(label);
  });

  it('keeps a 48 dp touch area through its hit slop', async () => {
    await renderWithI18n(
      <AttestationItem label={STATEMENT} checked={false} onChange={jest.fn()} dense />,
    );
    const slop = (tokens.size.touchMin - DENSE) / 2;
    expect(item()).toHaveProp('hitSlop', { top: slop, bottom: slop });
    expectTouchTarget(item());
    expect(touchTarget(item()).height).toBe(tokens.size.touchMin);
  });

  it('still checks on a press', async () => {
    const onChange = jest.fn();
    await renderWithI18n(
      <AttestationItem label={STATEMENT} checked={false} onChange={onChange} dense />,
    );
    await fireEvent.press(item());
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('without dense keeps the 56 dp row and no hit slop', async () => {
    await renderWithI18n(<Item />);
    expect(rowOf(item())).toHaveStyle({
      minHeight: tokens.layout.listRowOneLine,
    });
    expect(item().props.hitSlop).toBeUndefined();
  });
});
