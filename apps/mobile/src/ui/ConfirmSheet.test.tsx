// ConfirmSheet (07 §5.10 as amended by S0-67, D2; a11y-annotations P9): a confirmation with a consequence is a
// modal sheet from the bottom over a scrim: the title asking the question (a header), the body, then two
// full-width 56 dp buttons stacked, the action on top and the way out under it (outlined). The scrim, back and
// a swipe down keep (they never confirm); focus moves into the sheet; while the action runs it is busy and
// nothing closes the sheet. The library's sheet is replaced by its own mock, which records its props here.
import { tokens } from '@cousj/design-tokens';
import { act, fireEvent, isHiddenFromAccessibility, screen } from '@testing-library/react-native';
import {
  createElement,
  Fragment,
  useImperativeHandle,
  useState,
  type ComponentType,
  type ReactNode,
  type Ref,
} from 'react';
import {
  AccessibilityInfo,
  BackHandler,
  Pressable,
  View,
  type AccessibilityRole,
} from 'react-native';
import { renderWithI18n, visibleTexts } from '../test/render';
import { expectTouchTarget } from '../test/touch-target';
import { ConfirmSheet, type ConfirmSheetProps } from './ConfirmSheet';

// What the real modal receives and draws, unlike the library's mock (which draws its children only): the
// props are recorded, present and dismiss are spies, and the content is drawn as BottomSheet draws it, in
// the container it was given, after the backdrop and the handle it was given.
const mockSheet = {
  record: jest.fn<undefined, [MockModalProps]>(),
  present: jest.fn(),
  dismiss: jest.fn(),
};
/** The props the sheet was last drawn with. */
const sheetProps = (): MockModalProps => mockSheet.record.mock.lastCall?.[0] ?? {};
type Part = ComponentType<Record<string, unknown>>;
interface MockModalProps {
  children?: ReactNode;
  containerComponent?: ComponentType<{ children?: ReactNode }>;
  backdropComponent?: Part;
  handleComponent?: Part;
  onChange?: (index: number) => void;
  onDismiss?: () => void;
  enablePanDownToClose?: boolean;
  accessible?: boolean;
  accessibilityRole?: AccessibilityRole;
  accessibilityLabel?: string;
}
type LibraryA11y = Pick<MockModalProps, 'accessible' | 'accessibilityRole' | 'accessibilityLabel'>;
function MockBottomSheetModal({ ref, ...props }: MockModalProps & { ref?: Ref<unknown> }) {
  mockSheet.record(props);
  useImperativeHandle(ref, () => ({ present: mockSheet.present, dismiss: mockSheet.dismiss }));
  const parts = { style: {}, animatedIndex: { value: 0 }, animatedPosition: { value: 0 } };
  return createElement(
    props.containerComponent ?? Fragment,
    null,
    props.backdropComponent === undefined ? null : createElement(props.backdropComponent, parts),
    props.handleComponent === undefined ? null : createElement(props.handleComponent, parts),
    createElement(
      View,
      { testID: 'mock-sheet-content', ...mockLibraryA11y(props) },
      props.children,
    ),
  );
}
/** The library's defaults for its sheet content and its handle, unless the caller gives its own. */
function mockLibraryA11y(props: LibraryA11y): LibraryA11y {
  return {
    accessible: props.accessible ?? true,
    accessibilityRole: props.accessibilityRole ?? 'adjustable',
    accessibilityLabel: props.accessibilityLabel ?? 'Bottom Sheet',
  };
}
function mockHandle(props: LibraryA11y & Record<string, unknown>) {
  return createElement(View, { ...props, ...mockLibraryA11y(props) });
}
function mockBackdrop(props: Record<string, unknown>) {
  return createElement(View, { ...props, testID: 'confirm-sheet-backdrop' });
}
jest.mock('@gorhom/bottom-sheet', () => ({
  ...jest.requireActual<Record<string, unknown>>('@gorhom/bottom-sheet/mock'),
  BottomSheetModal: MockBottomSheetModal,
  BottomSheetBackdrop: mockBackdrop,
  BottomSheetHandle: mockHandle,
}));

const { sys } = tokens.color;
const TITLE = 'Accept anyway?';
const BODY =
  "With Nour Saliba's stop you'd reach CST Mar Roukoz at about 07:58, 3 min after your promise (07:55). The late-arrival rules still apply.";
const CONFIRM = 'Accept anyway';
const CANCEL = 'Cancel';
/** A control of the screen behind the sheet. */
const DONE = 'Done';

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
const hidden = { includeHiddenElements: true } as const;
type BackListener = Parameters<typeof BackHandler.addEventListener>[1];
const button = (name: string) => screen.getByRole('button', { name });
const fill = (name: string) => button(name).parent;

describe('ConfirmSheet (07 §5.10, S0-67)', () => {
  beforeEach(() => {
    mockSheet.record.mockClear();
    mockSheet.present.mockClear();
    mockSheet.dismiss.mockClear();
  });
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
    await act(() => sheetProps().onDismiss?.());
    let handled: boolean | null | undefined;
    await act(() => {
      handled = back?.({} as Parameters<BackListener>[0]);
    });
    expect(handled).toBe(true);
    expect(p.onCancel).toHaveBeenCalledTimes(3);
    expect(p.confirm.onPress).not.toHaveBeenCalled();
    expect(sheetProps().enablePanDownToClose).toBe(true);
    expect(screen.getByTestId('confirm-sheet-backdrop', hidden)).toHaveProp(
      'pressBehavior',
      'close',
    );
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
    expect(sheetProps().enablePanDownToClose).toBe(false);
    expect(screen.getByTestId('confirm-sheet-backdrop', hidden)).toHaveProp(
      'pressBehavior',
      'none',
    );
    let handled: boolean | null | undefined;
    await act(() => {
      handled = back?.({} as Parameters<BackListener>[0]);
    });
    expect(handled).toBe(true);
    expect(p.onCancel).not.toHaveBeenCalled();
  });

  it('opens with present and closes with dismiss; a close it asked for is not a cancel', async () => {
    const onCancel = jest.fn();
    function Host() {
      const [open, setOpen] = useState(true);
      return (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={DONE}
            onPress={() => setOpen(false)}
          />
          <ConfirmSheet {...props({ visible: open, onCancel })} />
        </>
      );
    }
    await renderWithI18n(<Host />);
    expect(mockSheet.present).toHaveBeenCalledTimes(1);
    // Behind the modal layer, so hidden from the reader while the sheet is open.
    await fireEvent.press(screen.getByRole('button', { name: DONE, ...hidden }));
    expect(mockSheet.dismiss).toHaveBeenCalledTimes(1);
    await act(() => sheetProps().onDismiss?.());
    expect(onCancel).not.toHaveBeenCalled();
    expect(screen.queryByRole('header', { name: TITLE })).toBeNull();
  });

  it('moves focus to its title once the sheet is open', async () => {
    const focus = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent');
    await renderWithI18n(<ConfirmSheet {...props()} />);
    // The library draws the content while the sheet opens: the title is focused once it is open.
    expect(focus).not.toHaveBeenCalled();
    await act(() => sheetProps().onChange?.(0));
    expect(focus).toHaveBeenCalledWith(expect.anything(), 'focus');
  });

  it('is modal over the screen: its layer hides what is behind it on iOS', async () => {
    await renderWithI18n(
      <>
        <View testID="the-screen" />
        <ConfirmSheet {...props()} />
      </>,
    );
    expect(isHiddenFromAccessibility(screen.getByTestId('the-screen', hidden))).toBe(true);
    const layer = screen.getByTestId('confirm-sheet-layer');
    expect(layer).toHaveProp('accessibilityViewIsModal', true);
    expect(layer).toHaveStyle({ position: 'absolute', top: 0, bottom: 0 });
    expect(layer).toContainElement(screen.getByRole('header', { name: TITLE }));
  });

  it("reads only its own content: not the library's sheet, handle or scrim (P9)", async () => {
    await renderWithI18n(<ConfirmSheet {...props()} />);
    expect(sheetProps()).toMatchObject({
      accessible: false,
      accessibilityRole: 'none',
      accessibilityLabel: '',
    });
    expect(screen.getByTestId('mock-sheet-content')).toHaveProp('accessible', false);
    const scrim = screen.getByTestId('confirm-sheet-backdrop', hidden);
    expect(scrim).toHaveProp('accessible', false);
    expect(isHiddenFromAccessibility(scrim)).toBe(true);
    expect(isHiddenFromAccessibility(screen.getByTestId('confirm-sheet-handle', hidden))).toBe(
      true,
    );
    expect(screen.queryByRole('adjustable')).toBeNull();
  });
});
