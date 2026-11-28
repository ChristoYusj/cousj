// QuickReplies (07 §5.8; 05 §13.4, S0-120): a row of chips above the composer, each a button named by its
// words that sends its code at once, 48 dp targets, the chat quick replies' 8 dp corner (radius.sm).
import { tokens } from '@cousj/design-tokens';
import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithI18n } from '../test/render';
import { expectTouchTarget } from '../test/touch-target';
import { QuickReplies } from './QuickReplies';

const REPLIES = [
  { code: 'at_pickup', label: "I'm at the pickup" },
  { code: 'running_5_late', label: '5 min late' },
  { code: 'on_my_way', label: 'On my way' },
];

describe('QuickReplies (07 §5.8)', () => {
  it('shows one 48 dp button per reply, named by its words, in order', async () => {
    await renderWithI18n(<QuickReplies replies={REPLIES} onSend={jest.fn()} />);
    const buttons = screen.getAllByRole('button');
    expect(buttons).toEqual(
      REPLIES.map((reply) => screen.getByRole('button', { name: reply.label })),
    );
    buttons.forEach((button) => expectTouchTarget(button));
  });

  it('sends the code of the reply pressed, at once', async () => {
    const onSend = jest.fn();
    await renderWithI18n(<QuickReplies replies={REPLIES} onSend={onSend} />);
    await fireEvent.press(screen.getByRole('button', { name: '5 min late' }));
    expect(onSend).toHaveBeenCalledWith('running_5_late');
  });

  it('sends nothing while disabled', async () => {
    const onSend = jest.fn();
    await renderWithI18n(<QuickReplies replies={REPLIES} onSend={onSend} disabled />);
    const button = screen.getByRole('button', { name: 'On my way' });
    expect(button).toBeDisabled();
    await fireEvent.press(button);
    expect(onSend).not.toHaveBeenCalled();
  });

  it('draws each chip with a 1 dp outline and the 8 dp corner', async () => {
    await renderWithI18n(<QuickReplies replies={REPLIES} onSend={jest.fn()} />);
    expect(screen.getByTestId('quick-replies-at_pickup')).toHaveStyle({
      borderWidth: 1,
      borderColor: tokens.color.sys.outline,
      borderRadius: tokens.radius.sm,
    });
  });

  it('scrolls sideways', async () => {
    await renderWithI18n(<QuickReplies replies={REPLIES} onSend={jest.fn()} />);
    expect(screen.getByTestId('quick-replies').props.horizontal).toBe(true);
  });
});
