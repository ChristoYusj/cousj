// ConfirmSheet (07 §5.10 as amended by S0-67, D2; a11y-annotations P9): a confirmation with a consequence is a
// modal sheet from the bottom over a scrim: the title asking the question (a header), the body, then two
// full-width 56 dp buttons stacked, the action on top and the way out under it (outlined). The scrim, back and
// a swipe down keep (they never confirm); focus moves into the sheet; while the action runs it is busy and
// nothing closes the sheet. The library's sheet is replaced by its own mock, which records its props here.
import { tokens } from '@cousj/design-tokens';
import { act, fireEvent, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { AccessibilityInfo, BackHandler } from 'react-native';
import { renderWithI18n, visibleTexts } from '../test/render';
import { expectTouchTarget } from '../test/touch-target';
import { ConfirmSheet, type ConfirmSheetProps } from './ConfirmSheet';

const mockSheet: { props?: Record<string, unknown> } = {};
jest.mock('@gorhom/bottom-sheet', () => ({
  ...jest.requireActual<Record<string, unknown>>('@gorhom/bottom-sheet/mock'),
  // The library's mock draws the content at once; this one also records the props it was given.
  BottomSheetModal: (props: Record<string, unknown> & { children?: ReactNode }) => {
    mockSheet.props = props;
    return props.children;
  },
}));

const { sys } = tokens.color;
const TITLE = 'Accept anyway?';
const BODY =
  "With Nour Saliba's stop you'd reach CST Mar Roukoz at about 07:58, 3 min after your promise (07:55). The late-arrival rules still apply.";
const CONFIRM = 'Accept anyway';
const CANCEL = 'Cancel';

function props(overrides: Partial<ConfirmSheetProps> = {}): ConfirmSheetProps {
  return {
    visible: true,
    title: TITLE,
    body: BODY,
    confirm: { label: CONFIRM, onPress: jest.fn(), icon: 'accept' },
    cancelLabel: CANCEL,
    onCancel: jest.fn(),
    ...overrides,
  };
}
type BackListener = Parameters<typeof BackHandler.addEventListener>[1];
const button = (name: string) => screen.getByRole('button', { name });
const fill = (name: string) => button(name).parent;

describe('ConfirmSheet (07 §5.10, S0-67)', () => {
  afterEach(() => jest.restoreAllMocks());

  it('shows nothing until it is opened', async () => {
    await renderWithI18n(<ConfirmSheet {...props({ visible: false })} />);
    expect(screen.queryByRole('header', { name: TITLE })).toBeNull();
    expect(screen.queryByRole('button', { name: CONFIRM })).toBeNull();
  });

  it('reads the title as a header, then the body, the action and the way out, in that order', async () => {
    await renderWithI18n(<ConfirmSheet {...props()} />);
    expect(screen.getByRole('header', { name: TITLE })).toBeOnTheScreen();
    const words = visibleTexts().filter((text) => !/^\p{Co}+$/u.test(text));
    expect(words).toEqual([TITLE, BODY, CONFIRM, CANCEL]);
  });

  it('draws the action as the 56 dp filled button and the way out as the outlined one', async () => {
    await renderWithI18n(<ConfirmSheet {...props()} />);
    expect(fill(CONFIRM)).toHaveStyle({ backgroundColor: sys.primary });
    expect(screen.getByTestId('confirm-sheet-confirm-box')).toHaveStyle({ alignSelf: 'stretch' });
    expect(fill(CANCEL)).toHaveStyle({ borderWidth: 1, borderColor: sys.outline });
    for (const name of [CONFIRM, CANCEL]) {
      expectTouchTarget(button(name));
      expect(button(name)).toHaveStyle({ minHeight: tokens.size.buttonLg });
    }
  });

  it('draws a destructive action in the error colours', async () => {
    await renderWithI18n(
      <ConfirmSheet
        {...props({ confirm: { label: 'Withdraw', onPress: jest.fn(), destructive: true } })}
      />,
    );
    expect(fill('Withdraw')).toHaveStyle({ backgroundColor: sys.error });
  });

  it('confirms only from the action button', async () => {
    const p = props();
    await renderWithI18n(<ConfirmSheet {...p} />);
    await fireEvent.press(button(CONFIRM));
    expect(p.confirm.onPress).toHaveBeenCalledTimes(1);
    expect(p.onCancel).not.toHaveBeenCalled();
  });

  it('keeps on Cancel, on the scrim or a swipe down, and on back (never confirms)', async () => {
    let back: BackListener | undefined;
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, handler) => {
      back = handler;
      return { remove: jest.fn() };
    });
    const p = props();
    await renderWithI18n(<ConfirmSheet {...p} />);
    await fireEvent.press(button(CANCEL));
    await act(() => (mockSheet.props?.['onDismiss'] as () => void)());
    let handled: boolean | null | undefined;
    await act(() => {
      handled = back?.({} as Parameters<BackListener>[0]);
    });
    expect(handled).toBe(true);
    expect(p.onCancel).toHaveBeenCalledTimes(3);
    expect(p.confirm.onPress).not.toHaveBeenCalled();
    expect(mockSheet.props?.['enablePanDownToClose']).toBe(true);
  });

  it('while the action runs: busy, the way out disabled, and nothing closes the sheet', async () => {
    let back: BackListener | undefined;
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, handler) => {
      back = handler;
      return { remove: jest.fn() };
    });
    const p = props({ confirm: { label: CONFIRM, onPress: jest.fn(), busy: true } });
    await renderWithI18n(<ConfirmSheet {...p} />);
    expect(button(CONFIRM)).toBeBusy();
    expect(button(CONFIRM)).toBeDisabled();
    expect(button(CANCEL)).toBeDisabled();
    expect(mockSheet.props?.['enablePanDownToClose']).toBe(false);
    let handled: boolean | null | undefined;
    await act(() => {
      handled = back?.({} as Parameters<BackListener>[0]);
    });
    expect(handled).toBe(true);
    expect(p.onCancel).not.toHaveBeenCalled();
  });

  it('is modal for the screen reader and moves focus to its title when it opens', async () => {
    const focus = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent');
    await renderWithI18n(<ConfirmSheet {...props()} testID="sheet" />);
    expect(screen.getByTestId('sheet')).toHaveProp('accessibilityViewIsModal', true);
    expect(focus).toHaveBeenCalledWith(expect.anything(), 'focus');
  });
});
