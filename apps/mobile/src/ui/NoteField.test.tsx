// NoteField (07 §5.2, APP-CONCEPT): AppTextField multiline, at most 200 characters, with a live counter
// that the screen reader hears politely only at 180 and at 200.
import { fireEvent, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { renderWithI18n } from '../test/render';
import { expectTouchTarget } from '../test/touch-target';
import { NOTE_MAX, NoteField } from './NoteField';

const LABEL = 'Note for the driver';

function Note({ initial = '' }: { initial?: string }) {
  const [value, setValue] = useState(initial);
  return <NoteField label={LABEL} value={value} onChangeText={setValue} />;
}

const input = () => screen.getByLabelText(LABEL);
const text = (length: number) => 'a'.repeat(length);

describe('NoteField (07 §5.2)', () => {
  let announce: jest.SpyInstance;
  beforeEach(() => {
    // React Native's Jest preset already mocks it: clear the calls of the test before.
    announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions');
    announce.mockClear();
  });
  afterEach(() => jest.restoreAllMocks());

  it('is a multiline field of at most 200 characters, found by its label', async () => {
    await renderWithI18n(<Note />);
    expect(NOTE_MAX).toBe(200);
    expect(input()).toHaveProp('multiline', true);
    expect(input()).toHaveProp('maxLength', 200);
    expect(screen.getByText('0 / 200')).toBeOnTheScreen();
    expectTouchTarget(input());
  });

  it('refuses the 201st character', async () => {
    await renderWithI18n(<Note initial={text(200)} />);
    await fireEvent.changeText(input(), text(201));
    expect(input()).toHaveDisplayValue(text(200));
    expect(screen.getByText('200 / 200')).toBeOnTheScreen();
  });

  it('announces the count politely at 180 and at 200, and at no other length', async () => {
    await renderWithI18n(<Note initial={text(178)} />);
    for (const length of [179, 180, 181, 199, 200, 199]) {
      await fireEvent.changeText(input(), text(length));
    }
    expect(announce.mock.calls).toEqual([
      ['180 of 200 characters', { queue: true }],
      ['200 of 200 characters', { queue: true }],
    ]);
  });

  it('announces 200 once when a paste goes past it, and nothing when the text stays the same', async () => {
    await renderWithI18n(<Note initial={text(150)} />);
    await fireEvent.changeText(input(), text(260));
    await fireEvent.changeText(input(), text(260));
    expect(announce.mock.calls).toEqual([['200 of 200 characters', { queue: true }]]);
  });

  it('shows its counter in the pseudo-locale', async () => {
    await renderWithI18n(<Note initial="Blue gate" />, { pseudo: true });
    expect(screen.getByText(/^\[9 \/ 200~+\]$/)).toBeOnTheScreen();
  });
});
