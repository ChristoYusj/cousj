// ListRow (05 §4.6): a whole-row press target, 56 dp with one line and 72 with two, whose one accessible
// name is its visible text (WCAG 2.5.3), with a chevron at the end. Queried by role and name.
import { icons, type AppIconName } from '@cousj/design-tokens/icons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { fireEvent, screen, within } from '@testing-library/react-native';
import { renderWithI18n } from '../test/render';
import { expectTouchTarget, touchTarget } from '../test/touch-target';
import { IconTile } from './IconTile';
import { ListRow } from './ListRow';

const TITLE = 'Privacy notice';
const LINE = 'What CoUSJ keeps and for how long';
const LONG = 'Marie-Joëlle Abou Jaoudé El Khoury Sfeir';

const glyph = (name: AppIconName) =>
  String.fromCodePoint(
    (MaterialCommunityIcons.glyphMap as Record<string, number>)[icons[name].mdi ?? ''] ?? 0,
  );

describe('ListRow (05 §4.6)', () => {
  it('one line: a button named by its title, 56 dp high', async () => {
    const onPress = jest.fn();
    await renderWithI18n(<ListRow title={TITLE} onPress={onPress} />);
    const row = screen.getByRole('button', { name: TITLE });
    expectTouchTarget(row);
    expect(touchTarget(row).height).toBe(56);
    await fireEvent.press(row);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('two lines: one name with both texts, 72 dp high', async () => {
    await renderWithI18n(<ListRow title={TITLE} supporting={LINE} onPress={jest.fn()} />);
    const row = screen.getByRole('button', { name: `${TITLE}, ${LINE}` });
    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(touchTarget(row).height).toBe(72);
    expect(screen.getByText(LINE)).toBeOnTheScreen();
  });

  it('ends with a hidden chevron and may lead with a hidden tile', async () => {
    await renderWithI18n(
      <ListRow
        title={TITLE}
        leading={<IconTile name="privacy" inRow testID="row-tile" />}
        onPress={jest.fn()}
      />,
    );
    expect(screen.getByText(glyph('chevron.next'), { includeHiddenElements: true })).toBeTruthy();
    expect(screen.queryByText(glyph('chevron.next'))).toBeNull();
    // The tile is drawn (pass 2: the hidden check alone passed with the leading node dropped)...
    expect(screen.getByTestId('row-tile', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByText(glyph('privacy'), { includeHiddenElements: true })).toBeTruthy();
    // ...and the screen reader skips it.
    expect(screen.queryByText(glyph('privacy'))).toBeNull();
    expect(screen.getByRole('button', { name: TITLE })).toBeOnTheScreen();
  });

  it('disabled: says so and ignores a press', async () => {
    const onPress = jest.fn();
    await renderWithI18n(<ListRow title={TITLE} onPress={onPress} disabled />);
    const row = screen.getByRole('button', { name: TITLE });
    expect(row).toBeDisabled();
    await fireEvent.press(row);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('disabled: its whole content, the tile and the chevron too, at 38 % (07 §3.8)', async () => {
    await renderWithI18n(
      <ListRow
        title={TITLE}
        supporting={LINE}
        leading={<IconTile name="privacy" inRow testID="row-tile" />}
        onPress={jest.fn()}
        disabled
      />,
    );
    const content = screen.getByTestId('list-row-content', { includeHiddenElements: true });
    expect(content).toHaveStyle({ opacity: 0.38 });
    const inside = { includeHiddenElements: true };
    expect(within(content).getByTestId('row-tile', inside)).toBeTruthy();
    expect(within(content).getByText(glyph('chevron.next'), inside)).toBeTruthy();
    expect(within(content).getByText(TITLE)).toBeOnTheScreen();
    expect(within(content).getByText(LINE)).toBeOnTheScreen();
  });

  it('enabled: its content at full opacity', async () => {
    await renderWithI18n(<ListRow title={TITLE} onPress={jest.fn()} />);
    expect(screen.getByTestId('list-row-content')).toHaveStyle({ opacity: 1 });
  });

  it('keeps a 40-character name in full in its name, on two lines at most on screen (07 §3.3)', async () => {
    expect(LONG).toHaveLength(40);
    await renderWithI18n(<ListRow title={LONG} onPress={jest.fn()} />);
    expect(screen.getByRole('button', { name: LONG })).toBeOnTheScreen();
    expect(screen.getByText(LONG).props.numberOfLines).toBe(2);
  });
});
