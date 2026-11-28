// The conversation's messages (05 M42, S0-120; 07 §5.8): oldest first, a day separator before each Beirut
// day ("Yesterday", "Today", else "Mon 5 Oct"), each bubble read with the sender's full name and the Beirut
// time, a quick reply in the sender's words, plain text only; the empty line when there is no message.
import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithI18n, visibleTexts } from '../../../test/render';
import { MessageThread, type ChatMessage } from '../components/MessageThread';

const NOW = new Date('2026-10-12T04:40:00Z'); // Mon 12 Oct, 07:40 in Beirut
const OTHER = 'Karim Haddad';

function message(fields: Partial<ChatMessage> & Pick<ChatMessage, 'id' | 'at'>): ChatMessage {
  return {
    mine: false,
    side: 'driver',
    body: null,
    quickReplyCode: null,
    state: 'sent',
    ...fields,
  };
}

const THREAD: ChatMessage[] = [
  message({
    id: 'm1',
    at: '2026-10-05T06:00:00Z',
    body: 'Is the seat still free?',
    mine: true,
    side: 'passenger',
  }),
  message({
    id: 'm2',
    at: '2026-10-11T15:20:00Z',
    body: "Hi Karim, I'll be at the bus stop.",
    mine: true,
    side: 'passenger',
  }),
  message({ id: 'm3', at: '2026-10-11T15:31:00Z', body: 'Perfect, see you tomorrow!' }),
  // 00:30 on the 12th in Beirut, still the 11th in UTC.
  message({ id: 'm4', at: '2026-10-11T21:30:00Z', quickReplyCode: 'on_my_way' }),
  message({ id: 'm5', at: '2026-10-12T04:38:00Z', quickReplyCode: 'at_pickup' }),
];

describe('MessageThread (05 M42)', () => {
  it('puts a day separator before each Beirut day, read as a header', async () => {
    await renderWithI18n(<MessageThread messages={THREAD} otherName={OTHER} now={NOW} />);
    const days = ['Mon 5 Oct', 'Yesterday', 'Today'];
    expect(visibleTexts().filter((text) => days.includes(text))).toEqual(days);
    days.forEach((day) => expect(screen.getByRole('header', { name: day })).toBeOnTheScreen());
  });

  it("reads theirs with the other member's full name and mine as yours, with Beirut times", async () => {
    await renderWithI18n(<MessageThread messages={THREAD} otherName={OTHER} now={NOW} />);
    expect(
      screen.getByRole('text', { name: 'Karim Haddad, 18:31: Perfect, see you tomorrow!' }),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole('text', { name: "You, 18:20: Hi Karim, I'll be at the bus stop., Sent" }),
    ).toBeOnTheScreen();
  });

  it("writes a quick reply in the sender's words", async () => {
    await renderWithI18n(<MessageThread messages={THREAD} otherName={OTHER} now={NOW} />);
    expect(screen.getByText("I'm at the pickup point")).toBeOnTheScreen();
    expect(screen.getByText('On my way')).toBeOnTheScreen();
  });

  it('retries the failed message pressed', async () => {
    const onRetry = jest.fn();
    const failed = message({
      id: 'm9',
      at: '2026-10-12T04:39:00Z',
      body: 'Running late',
      mine: true,
      side: 'passenger',
      state: 'failed',
    });
    await renderWithI18n(
      <MessageThread messages={[failed]} otherName={OTHER} now={NOW} onRetry={onRetry} />,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetry).toHaveBeenCalledWith('m9');
  });

  it('shows the empty line when there is no message', async () => {
    await renderWithI18n(<MessageThread messages={[]} otherName={OTHER} now={NOW} />);
    expect(screen.getByText('Say hello or use a quick reply.')).toBeOnTheScreen();
  });
});
