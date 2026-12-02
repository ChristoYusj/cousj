// ChatComposer (07 §5.8; 05 M42, S0-120): the "Message" field, multi-line, 1,000 characters with the counter
// from 800, and the round navy send button, disabled while the draft is empty or a send runs. No attachment.
import { tokens } from '@cousj/design-tokens';
import { fireEvent, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { renderWithI18n } from '../test/render';
import { expectTouchTarget } from '../test/touch-target';
import { CHAT_MAX, ChatComposer } from './ChatComposer';

function Composer({ initial = '', onSend = jest.fn(), sending = false }) {
  const [value, setValue] = useState(initial);
  return <ChatComposer value={value} onChangeText={setValue} onSend={onSend} sending={sending} />;
}

const send = () => screen.getByRole('button', { name: 'Send' });
const field = () => screen.getByLabelText('Message');

describe('ChatComposer (07 §5.8)', () => {
  it('holds a multi-line "Message" field and a 48 dp send button, disabled while empty', async () => {
    await renderWithI18n(<Composer />);
    expect(field().props.multiline).toBe(true);
    expectTouchTarget(send());
    expect(send()).toBeDisabled();
  });

  it('keeps send disabled for white space alone', async () => {
    await renderWithI18n(<Composer initial={'  \n '} />);
    expect(send()).toBeDisabled();
  });

  it('sends a draft with words in it', async () => {
    const onSend = jest.fn();
    await renderWithI18n(<Composer onSend={onSend} />);
    await fireEvent.changeText(field(), 'See you at the bus stop');
    expect(send()).toBeEnabled();
    await fireEvent.press(send());
    expect(onSend).toHaveBeenCalledTimes(1);
  });

  it('is disabled while a send runs', async () => {
    await renderWithI18n(<Composer initial="On my way" sending />);
    expect(send()).toBeDisabled();
  });

  it('shows no counter under 800 characters and the counter from 800', async () => {
    await renderWithI18n(<Composer initial={'a'.repeat(799)} />);
    expect(screen.queryByText(`799 / ${String(CHAT_MAX)}`)).toBeNull();
    await fireEvent.changeText(field(), 'a'.repeat(800));
    expect(screen.getByText(`800 / ${String(CHAT_MAX)}`)).toBeOnTheScreen();
  });

  it('cuts a draft at 1,000 characters', async () => {
    await renderWithI18n(<Composer initial={'a'.repeat(900)} />);
    await fireEvent.changeText(field(), 'a'.repeat(1200));
    expect(CHAT_MAX).toBe(1000);
    expect(field().props.value).toHaveLength(1000);
  });

  // The review of B35: a cut at 1,000 UTF-16 units split an emoji into a lone half. The field counts
  // UTF-16 units, as the phone's own limit does, so a character that does not fit is left out whole.
  it('never splits a character at the limit', async () => {
    const emoji = '\u{1F697}';
    await renderWithI18n(<Composer initial={'a'.repeat(900)} />);
    await fireEvent.changeText(field(), `${'a'.repeat(999)}${emoji}`);
    expect(field().props.value).toBe('a'.repeat(999));
    await fireEvent.changeText(field(), `${'a'.repeat(998)}${emoji}`);
    expect(field().props.value).toBe(`${'a'.repeat(998)}${emoji}`);
  });

  // Round 2 of the review: below 800 the field has no limit of its own, so a paste into a short draft is
  // cut by the composer alone.
  it('cuts a long paste into a short draft at 1,000, by whole characters', async () => {
    await renderWithI18n(<Composer />);
    await fireEvent.changeText(field(), 'a'.repeat(1200));
    expect(field().props.value).toBe('a'.repeat(1000));
    await fireEvent.changeText(field(), '');
    await fireEvent.changeText(field(), `${'a'.repeat(999)}\u{1F697}`);
    expect(field().props.value).toBe('a'.repeat(999));
  });

  it('keeps nothing after a character that does not fit', async () => {
    await renderWithI18n(<Composer />);
    await fireEvent.changeText(field(), `${'a'.repeat(999)}\u{1F697}b`);
    expect(field().props.value).toBe('a'.repeat(999));
  });

  it('draws the send button round and navy (S0-120)', async () => {
    await renderWithI18n(<Composer initial="On my way" />);
    expect(screen.getByTestId('chat-composer-send-container')).toHaveStyle({
      backgroundColor: tokens.color.sys.primary,
      borderRadius: tokens.radius.full,
    });
  });
});
