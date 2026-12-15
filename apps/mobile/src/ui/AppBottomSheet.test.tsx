// AppBottomSheet (05 §4.9, MOB-05; 07 §5.1; S0-66, S0-93; B27): the map screens' sheet, three heights (peek, half,
// full) and the ActionBar pinned below it at every height. The handle is the button that steps the height (no
// chevron, S0-93), so the sheet is resized with a single tap and never needs a drag (WCAG 2.5.7).
import BottomSheet from '@gorhom/bottom-sheet';
import { fireEvent, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { expectTouchTarget } from '../test/touch-target';
import { renderWithI18n } from '../test/render';
import { AppBottomSheet, sheetSnapPoints } from './AppBottomSheet';

describe('sheetSnapPoints', () => {
  // Android, as drawn on the S3-MapSheet board: an 800 dp screen, a 24 dp status bar, the 104 dp bar.
  it('fits the peek to its content, puts the half at mid-screen and the full under the back button', () => {
    expect(sheetSnapPoints({ screen: 800, insetTop: 24, bar: 104, peek: 60 })).toEqual([
      212, // the 48 dp handle row + the 60 dp peek + the bar under it
      400, // the sheet's top at mid-screen
      680, // the sheet's top at 120: under the back button and the attribution
    ]);
  });

  it('keeps the three heights in order when the peek is tall (large text)', () => {
    const [peek, half, full] = sheetSnapPoints({ screen: 640, insetTop: 0, bar: 104, peek: 300 });
    expect(peek).toBe(452);
    expect(half).toBeGreaterThan(peek);
    expect(full).toBeGreaterThan(half);
    expect(full).toBeLessThanOrEqual(640);
  });
});

describe('AppBottomSheet', () => {
  const snap = jest.spyOn(BottomSheet.prototype, 'snapToIndex');
  beforeEach(() => snap.mockClear());

  async function renderSheet(onIndexChange = jest.fn()) {
    await renderWithI18n(
      <AppBottomSheet
        peek={<Text>Near Kaslik</Text>}
        bar={<Text testID="the-bar">Confirm this point</Text>}
        onIndexChange={onIndexChange}
      >
        <Text>Use my location</Text>
      </AppBottomSheet>,
    );
    return onIndexChange;
  }

  it('shows the peek, the lists and the bar', async () => {
    await renderSheet();
    expect(screen.getByText('Near Kaslik')).toBeOnTheScreen();
    expect(screen.getByText('Use my location')).toBeOnTheScreen();
    expect(screen.getByTestId('the-bar')).toBeOnTheScreen();
  });

  it('draws the bar outside the sheet, so no part of the sheet covers it', async () => {
    await renderSheet();
    const sheet = screen.getByTestId('app-bottom-sheet-content');
    expect(sheet).not.toContainElement(screen.getByTestId('the-bar'));
    expect(screen.getByTestId('app-bottom-sheet-bar')).toContainElement(
      screen.getByTestId('the-bar'),
    );
  });

  it('steps peek → half → full → peek with the handle, a 48 dp button named for what it does', async () => {
    const onIndexChange = await renderSheet();
    const handle = () => screen.getByRole('button', { name: /^Show (more|less)$/ });
    expectTouchTarget(handle());
    expect(handle()).toHaveAccessibleName('Show more');

    fireEvent.press(handle());
    expect(snap).toHaveBeenLastCalledWith(1);
    expect(onIndexChange).toHaveBeenLastCalledWith(1, expect.any(Number));
    expect(handle()).toHaveAccessibleName('Show more');

    fireEvent.press(handle());
    expect(snap).toHaveBeenLastCalledWith(2);
    expect(handle()).toHaveAccessibleName('Show less');

    fireEvent.press(handle());
    expect(snap).toHaveBeenLastCalledWith(0);
    expect(onIndexChange).toHaveBeenLastCalledWith(0, expect.any(Number));
    expect(handle()).toHaveAccessibleName('Show more');
  });

  it('reports the height a drag settles on, so the screen can hide its map buttons at full', async () => {
    const onIndexChange = await renderSheet();
    const sheet = screen.UNSAFE_getByType(BottomSheet);
    expect(sheet.props.enableDynamicSizing).toBe(false);
    expect(sheet.props.snapPoints).toHaveLength(3);
    fireEvent(sheet, 'change', 2);
    expect(onIndexChange).toHaveBeenLastCalledWith(2, sheet.props.snapPoints[2]);
    expect(screen.getByRole('button', { name: 'Show less' })).toBeOnTheScreen();
  });

  it('opens at the index the screen gives (full when the map cannot load)', async () => {
    await renderWithI18n(
      <AppBottomSheet peek={null} bar={null} initialIndex={2}>
        <Text>Recent</Text>
      </AppBottomSheet>,
    );
    expect(screen.UNSAFE_getByType(BottomSheet).props.index).toBe(2);
    expect(screen.getByRole('button', { name: 'Show less' })).toBeOnTheScreen();
  });
});
