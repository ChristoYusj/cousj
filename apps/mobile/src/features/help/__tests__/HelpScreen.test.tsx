// M67 "Help & contact" (05 M67 as amended by S0-125, H1): the bar with Back and the title, the questions first,
// each opening its answer in place, then a bottom bar: Contact support (filled) and "Report a problem with the
// app" (a text button) under it. While the support address loads, Contact support is busy; with none, a line
// says so and neither button is drawn. A pure screen: the address state and the actions are props.
import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithI18n } from '../../../test/render';
import { expectTouchTarget } from '../../../test/touch-target';
import { FAQ } from '../faq';
import { HelpScreen, type HelpScreenProps } from '../screens/HelpScreen';

const CONTACT = 'Contact support';
const REPORT = 'Report a problem with the app';
const NONE = "The support contact isn't available right now. Please try again later.";
const FIRST_Q = 'Who can use CoUSJ?';
const FIRST_A =
  'Members of the USJ community aged 18 or over, signed in with their USJ account. Everyone in the car is a signed-in member.';

function props(over: Partial<HelpScreenProps> = {}): HelpScreenProps {
  return {
    contact: { status: 'ready', available: true },
    onBack: jest.fn(),
    onContact: jest.fn(),
    onReport: jest.fn(),
    ...over,
  };
}

describe('HelpScreen', () => {
  it('shows the title as a header and a Back button that goes back', async () => {
    const p = props();
    await renderWithI18n(<HelpScreen {...p} />);
    expect(screen.getByRole('header', { name: 'Help & contact' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(p.onBack).toHaveBeenCalledTimes(1);
  });

  it('lists every question, closed, each a button with its expanded state', async () => {
    await renderWithI18n(<HelpScreen {...props()} />);
    expect(FAQ.length).toBeGreaterThanOrEqual(5);
    for (const question of screen.getAllByTestId(/^help\.faq\.[a-zA-Z]+$/)) {
      expect(question.props.accessibilityRole).toBe('button');
      expect(question.props.accessibilityState).toMatchObject({ expanded: false });
    }
    expect(screen.getAllByTestId(/^help\.faq\.[a-zA-Z]+$/)).toHaveLength(FAQ.length);
    expect(screen.queryByText(FIRST_A)).toBeNull();
  });

  it('opens an answer in place, and closes it again', async () => {
    await renderWithI18n(<HelpScreen {...props()} />);
    const question = screen.getByRole('button', { name: FIRST_Q });
    await fireEvent.press(question);
    expect(screen.getByText(FIRST_A)).toBeTruthy();
    expect(screen.getByRole('button', { name: FIRST_Q }).props.accessibilityState).toMatchObject({
      expanded: true,
    });
    await fireEvent.press(screen.getByRole('button', { name: FIRST_Q }));
    expect(screen.queryByText(FIRST_A)).toBeNull();
  });

  it('keeps several answers open at once', async () => {
    await renderWithI18n(<HelpScreen {...props()} />);
    const [first, second] = screen.getAllByTestId(/^help\.faq\.[a-zA-Z]+$/);
    if (first === undefined || second === undefined) throw new Error('two questions expected');
    await fireEvent.press(first);
    await fireEvent.press(second);
    expect(screen.getAllByTestId(/^help\.answer\./)).toHaveLength(2);
  });

  it('gives each question a touch target of at least 48 dp', async () => {
    await renderWithI18n(<HelpScreen {...props()} />);
    for (const question of screen.getAllByTestId(/^help\.faq\.[a-zA-Z]+$/))
      expectTouchTarget(question);
  });

  it('puts Contact support, then Report a problem, at the bottom, each calling its own action', async () => {
    const p = props();
    await renderWithI18n(<HelpScreen {...p} />);
    await fireEvent.press(screen.getByRole('button', { name: CONTACT }));
    await fireEvent.press(screen.getByRole('button', { name: REPORT }));
    expect(p.onContact).toHaveBeenCalledTimes(1);
    expect(p.onReport).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('help.bar-primary')).toBeTruthy();
    expect(screen.getByTestId('help.bar-text')).toBeTruthy();
  });

  it('keeps Contact support busy while the address loads, and Report a problem off', async () => {
    const p = props({ contact: { status: 'loading' } });
    await renderWithI18n(<HelpScreen {...p} />);
    expect(screen.getByRole('button', { name: CONTACT }).props.accessibilityState).toMatchObject({
      busy: true,
      disabled: true,
    });
    expect(screen.getByRole('button', { name: REPORT }).props.accessibilityState).toMatchObject({
      disabled: true,
    });
  });

  it('says the contact is not available, with no buttons, when there is no address', async () => {
    await renderWithI18n(
      <HelpScreen {...props({ contact: { status: 'ready', available: false } })} />,
    );
    expect(screen.getByText(NONE)).toBeTruthy();
    expect(screen.queryByRole('button', { name: CONTACT })).toBeNull();
    expect(screen.queryByRole('button', { name: REPORT })).toBeNull();
    // The questions still work.
    expect(screen.getByRole('button', { name: FIRST_Q })).toBeTruthy();
  });
});
