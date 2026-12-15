// ModalSheet: a screen's own content in a modal sheet. Drawn while visible; back closes it, except while busy.
import { act, fireEvent, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { BackHandler, Pressable, Text } from 'react-native';
import { renderWithI18n } from '../test/render';
import { ModalSheet } from './ModalSheet';

jest.mock('@gorhom/bottom-sheet', () =>
  jest.requireActual<Record<string, unknown>>('@gorhom/bottom-sheet/mock'),
);

/** A page that opens the sheet, and makes it busy, from its own buttons. */
function Page({ onDismiss }: { onDismiss: () => void }) {
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Open"
        onPress={() => setVisible(true)}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Busy"
        onPress={() => setBusy((b) => !b)}
      />
      <ModalSheet visible={visible} busy={busy} onDismiss={onDismiss}>
        <Text>Inside</Text>
      </ModalSheet>
    </>
  );
}

describe('ModalSheet', () => {
  afterEach(() => jest.restoreAllMocks());

  it('draws its content once opened, nothing before', async () => {
    await renderWithI18n(<Page onDismiss={jest.fn()} />);
    expect(screen.queryByText('Inside')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Open' }));
    expect(screen.getByText('Inside')).toBeOnTheScreen();
  });

  it('closes on back, but not while busy', async () => {
    let back: (() => unknown) | null = null;
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, handler) => {
      back = () => (handler as () => unknown)();
      return { remove: jest.fn() };
    });
    const onDismiss = jest.fn();
    await renderWithI18n(<Page onDismiss={onDismiss} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Open' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Busy' }));
    await act(() => (back as (() => unknown) | null)?.());
    expect(onDismiss).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Busy' }));
    await act(() => (back as (() => unknown) | null)?.());
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
