// M62b, My reports (05 M62 "list_my_reports: status only: Received, Under review, Closed"; a member sees the
// category, the date and the status, never the target or an outcome). A pure screen fed by props.
import { act, fireEvent, screen } from '@testing-library/react-native';
import { renderWithI18n, visibleTexts } from '../../../test/render';
import { MyReportsScreen, type MyReportRow, type MyReportsScreenProps } from '../index';

// 2026-10-05T04:25:00Z is Mon 5 Oct in Beirut; 2026-10-06T22:30:00Z is Wed 7 Oct (UTC+3, after midnight).
const ROWS: MyReportRow[] = [
  { id: 'r1', category: 'unsafe_driving', status: 'open', createdAt: '2026-10-05T04:25:00Z' },
  { id: 'r2', category: 'harassment', status: 'in_review', createdAt: '2026-10-04T10:00:00Z' },
  { id: 'r3', category: 'fake_identity', status: 'escalated', createdAt: '2026-10-03T10:00:00Z' },
  { id: 'r4', category: 'other', status: 'actioned', createdAt: '2026-10-02T10:00:00Z' },
  {
    id: 'r5',
    category: 'asked_for_cash_or_fare',
    status: 'dismissed',
    createdAt: '2026-10-06T22:30:00Z',
  },
];

function props(state: MyReportsScreenProps['state']): MyReportsScreenProps {
  return { state, onRetry: jest.fn(), onHelp: jest.fn() };
}

describe('MyReportsScreen (M62b)', () => {
  afterEach(() => jest.useRealTimers());

  it('lists each report: category, Beirut date and a status word, in the given order', async () => {
    await renderWithI18n(<MyReportsScreen {...props({ status: 'ready', reports: ROWS })} />);
    expect(visibleTexts()).toEqual([
      'Unsafe driving',
      'Mon 5 Oct',
      'Received',
      'Harassment or threats',
      'Sun 4 Oct',
      'Under review',
      'Fake or impersonated profile',
      'Sat 3 Oct',
      'Under review',
      'Other',
      'Fri 2 Oct',
      'Closed',
      'Asked for cash or more money',
      'Wed 7 Oct',
      'Closed',
    ]);
  });

  it('each row reads as one sentence: category, date, status', async () => {
    await renderWithI18n(<MyReportsScreen {...props({ status: 'ready', reports: ROWS })} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(5);
    expect(screen.getByLabelText('Unsafe driving, Mon 5 Oct, Received')).toBeOnTheScreen();
    expect(screen.getByLabelText('Other, Fri 2 Oct, Closed')).toBeOnTheScreen();
  });

  it('shows the status only: no outcome, no name, no sanction', async () => {
    await renderWithI18n(<MyReportsScreen {...props({ status: 'ready', reports: ROWS })} />);
    const text = visibleTexts().join(' ');
    expect(text).not.toMatch(/actioned|dismissed|escalated|warn|suspend|ban|student/iu);
    expect(screen.queryAllByRole('button')).toEqual([]);
  });

  it('knows the categories only the system files (spam, rating follow-up)', async () => {
    await renderWithI18n(
      <MyReportsScreen
        {...props({
          status: 'ready',
          reports: [
            { id: 'a', category: 'spam', status: 'open', createdAt: '2026-10-05T04:25:00Z' },
            {
              id: 'b',
              category: 'low_rating_followup',
              status: 'open',
              createdAt: '2026-10-05T04:25:00Z',
            },
            { id: 'c', category: 'payment', status: 'open', createdAt: '2026-10-05T04:25:00Z' },
            {
              id: 'd',
              category: 'discrimination',
              status: 'open',
              createdAt: '2026-10-05T04:25:00Z',
            },
            { id: 'e', category: 'charter', status: 'open', createdAt: '2026-10-05T04:25:00Z' },
          ],
        })}
      />,
    );
    expect(screen.getByText('Spam')).toBeOnTheScreen();
    expect(screen.getByText('Rating follow-up')).toBeOnTheScreen();
    expect(screen.getByText('Payment problem')).toBeOnTheScreen();
    // A discrimination report reads as such; a charter report names the charter label.
    expect(screen.getByText('Discrimination')).toBeOnTheScreen();
    expect(screen.getByText("Didn't respect the charter")).toBeOnTheScreen();
  });

  it('loads with skeleton rows, said as "Loading My reports" after 300 ms', async () => {
    jest.useFakeTimers();
    await renderWithI18n(<MyReportsScreen {...props({ status: 'loading' })} />);
    await act(() => jest.advanceTimersByTime(300));
    expect(screen.getByLabelText('Loading My reports')).toBeOnTheScreen();
  });

  it('empty: one line, no list', async () => {
    await renderWithI18n(<MyReportsScreen {...props({ status: 'ready', reports: [] })} />);
    expect(screen.getByText("You haven't sent any reports.")).toBeOnTheScreen();
    expect(screen.queryAllByRole('listitem')).toEqual([]);
  });

  it('a failed load has Get help, which calls onHelp (B26)', async () => {
    const p = props({ status: 'error' });
    await renderWithI18n(<MyReportsScreen {...p} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Get help' }));
    expect(p.onHelp).toHaveBeenCalledTimes(1);
  });

  it('a failed load says so and retries with Try again', async () => {
    const p = props({ status: 'error' });
    await renderWithI18n(<MyReportsScreen {...p} />);
    expect(screen.getByText("Something went wrong. Your reports didn't load.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(p.onRetry).toHaveBeenCalledTimes(1);
  });

  it('a retry in progress is busy', async () => {
    await renderWithI18n(<MyReportsScreen {...props({ status: 'error', retrying: true })} />);
    expect(screen.getByRole('button', { name: 'Try again' })).toBeBusy();
  });
});
