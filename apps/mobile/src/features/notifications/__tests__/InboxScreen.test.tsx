// M43, the notifications inbox (05 M43, S0-121; B25), as a pure screen fed by props: no server call. Today,
// then Earlier, in Beirut calendar days; each row's text rendered on the device from its type's key and its
// ctx; the time at the row's end; new rows named "Unread"; the empty state with no action; a tap hands
// notificationRoute's answer to the caller; the caller is told once when the inbox has been seen, so it
// marks everything read (S0-121: no "Mark all as read").
import { tokens } from '@cousj/design-tokens';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { StyleSheet, type ViewStyle } from 'react-native';
import { renderWithI18n, visibleTexts } from '../../../test/render';
import { InboxScreen, type InboxRow, type InboxScreenProps } from '../screens/InboxScreen';

// A thin space, then a word joiner (lib/time.ts).
const THIN = String.fromCharCode(0x2009, 0x2060);
const CAMPUS = '3f2b8c1e-6a4d-4b7e-9c2a-1d5e8f0a7b3c';
const TRIP = 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d';
const REQUEST = 'b2c3d4e5-f6a7-4b8c-9d0e-1f2a3b4c5d6e';
const campusCodes: ReadonlyMap<string, string> = new Map([[CAMPUS, 'CST']]);
// Mon 12 Oct 2026, 07:12 in Beirut (UTC+3).
const NOW = new Date('2026-10-12T04:12:00Z');
const at = (iso: string) => new Date(iso);

let seq = 0;
const row = (
  type: string,
  ctx: InboxRow['ctx'],
  createdAt: Date,
  readAt: Date | null = null,
): InboxRow => {
  seq += 1;
  return {
    id: `00000000-0000-4000-8000-${String(seq).padStart(12, '0')}`,
    type,
    ctx,
    createdAt,
    readAt,
  };
};
const toCst = { campus_id: CAMPUS, direction: 'to_campus', departure_at: '2026-10-12T04:30:00Z' };

const ready = (notifications: InboxRow[]): InboxScreenProps['state'] => ({
  kind: 'ready',
  notifications,
});
const show = (state: InboxScreenProps['state'], props: Partial<InboxScreenProps> = {}) =>
  renderWithI18n(
    <InboxScreen
      state={state}
      now={NOW}
      campusCodes={campusCodes}
      onSeen={() => undefined}
      onOpen={() => undefined}
      onHelp={() => undefined}
      {...props}
    />,
  );
const button = (name: string) => screen.getByRole('button', { name });

describe('InboxScreen (05 M43)', () => {
  it('shows "No notifications yet." with no action when there is nothing (07 §5.11)', async () => {
    await show(ready([]));
    expect(screen.getByText('No notifications yet.')).toBeOnTheScreen();
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('puts the rows of the Beirut day under Today and the others under Earlier', async () => {
    await show(
      ready([
        row(
          'reminder.t60',
          { ...toCst, driver_name: 'Karim Haddad', pickup_at: '2026-10-12T04:41:00Z' },
          at('2026-10-11T21:10:00Z'),
        ),
        row('invite.accepted', { ...toCst, member_name: 'Rami Fares' }, at('2026-10-11T20:50:00Z')),
      ]),
    );
    expect(screen.getByRole('header', { name: 'Today' })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Earlier' })).toBeOnTheScreen();
    // 00:10 on Mon 12 Oct is today, 23:50 on Sun 11 Oct is not, though both are under 9 hours old.
    expect(
      button(
        `Unread, Your ride is in an hour, Pickup between 07:39 and 07:43 with Karim Haddad, 00:10`,
      ),
    ).toBeOnTheScreen();
    expect(
      button('Unread, Rami Fares accepted your invite, Mon 12 Oct · to CST, Yesterday'),
    ).toBeOnTheScreen();
    const texts = visibleTexts();
    expect(texts.indexOf('Today')).toBeLessThan(texts.indexOf('Your ride is in an hour'));
    expect(texts.indexOf('Your ride is in an hour')).toBeLessThan(texts.indexOf('Earlier'));
    expect(texts.indexOf('Earlier')).toBeLessThan(texts.indexOf('Rami Fares accepted your invite'));
  });

  it('has no Today header when every row is older, and no Earlier header when none is', async () => {
    await show(
      ready([
        row(
          'request.created',
          { ...toCst, member_name: 'Maya Khoury' },
          at('2026-10-12T04:05:00Z'),
        ),
      ]),
    );
    expect(screen.queryByRole('header', { name: 'Earlier' })).toBeNull();
    expect(screen.getByRole('header', { name: 'Today' })).toBeOnTheScreen();
    await show(
      ready([row('request.created', { member_name: 'Maya Khoury' }, at('2026-10-10T04:05:00Z'))]),
    );
    expect(screen.queryByRole('header', { name: 'Today' })).toBeNull();
    expect(screen.getByRole('header', { name: 'Earlier' })).toBeOnTheScreen();
  });

  it('writes each type that has a sentence from its key and its ctx', async () => {
    await show(
      ready([
        row(
          'request.created',
          { ...toCst, member_name: 'Maya Khoury' },
          at('2026-10-12T04:05:00Z'),
        ),
        row(
          'trip.edited',
          {
            ...toCst,
            driver_name: 'Karim Haddad',
            old_departure_at: '2026-10-12T04:30:00Z',
            new_departure_at: '2026-10-12T04:40:00Z',
          },
          at('2026-10-11T10:00:00Z'),
        ),
        row(
          'reminder.t60',
          {
            campus_id: CAMPUS,
            direction: 'from_campus',
            departure_at: '2026-10-12T14:30:00Z',
            driver_name: 'Karim Haddad',
          },
          at('2026-10-12T03:30:00Z'),
        ),
      ]),
    );
    expect(screen.getByText('Maya Khoury asks for a seat')).toBeOnTheScreen();
    expect(screen.getByText('Mon 12 Oct · to CST')).toBeOnTheScreen();
    expect(screen.getByText("Karim Haddad changed Monday's trip")).toBeOnTheScreen();
    expect(screen.getByText('Departure 07:30 → 07:40')).toBeOnTheScreen();
    expect(screen.getByText('Leaves CST 17:30 with Karim Haddad')).toBeOnTheScreen();
  });

  it('shows the to-campus reminder as the pickup range, on one line', async () => {
    await show(
      ready([
        row(
          'reminder.t60',
          { ...toCst, driver_name: 'Karim Haddad', pickup_at: '2026-10-12T04:41:00Z' },
          at('2026-10-12T03:41:00Z'),
        ),
      ]),
    );
    expect(
      screen.getByText(`Pickup 07:39${THIN}–${THIN}07:43 with Karim Haddad`),
    ).toBeOnTheScreen();
  });

  it('writes "Trip update" for a type it has no sentence for, and the title without a name for a row whose ctx lacks it (B34)', async () => {
    await show(
      ready([
        row('staff.something_new', {}, at('2026-10-12T04:00:00Z')),
        row('request.accepted', { trip_id: TRIP }, at('2026-10-12T03:00:00Z')),
        row('request.created', { request_id: REQUEST }, at('2026-10-12T02:00:00Z')),
      ]),
    );
    expect(screen.getAllByText('Trip update')).toHaveLength(1);
    expect(screen.getByText('Request accepted')).toBeOnTheScreen();
    expect(screen.getByText('New seat request')).toBeOnTheScreen();
    expect(screen.queryByText(/asks for a seat/)).toBeNull();
  });

  it('leaves the second line out when its campus is not in the list', async () => {
    await show(
      ready([
        row(
          'invite.accepted',
          { ...toCst, campus_id: TRIP, member_name: 'Rami Fares' },
          at('2026-10-12T04:00:00Z'),
        ),
      ]),
    );
    expect(button('Unread, Rami Fares accepted your invite, 07:00')).toBeOnTheScreen();
  });

  it('writes the time as the clock today, Yesterday, the weekday within the week, then the date', async () => {
    const plain = { member_name: 'Maya Khoury' };
    await show(
      ready([
        row('request.created', plain, at('2026-10-12T04:05:00Z'), NOW),
        row('request.created', plain, at('2026-10-11T04:05:00Z'), NOW),
        row('request.created', plain, at('2026-10-06T04:05:00Z'), NOW),
        row('request.created', plain, at('2026-10-05T04:05:00Z'), NOW),
      ]),
    );
    for (const time of ['07:05', 'Yesterday', 'Tue', 'Mon 5 Oct']) {
      expect(button(`Maya Khoury asks for a seat, ${time}`)).toBeOnTheScreen();
    }
  });

  it('names only the rows that were new when the inbox opened "Unread"', async () => {
    await show(
      ready([
        row('request.created', { member_name: 'Maya Khoury' }, at('2026-10-12T04:05:00Z')),
        row(
          'request.created',
          { member_name: 'Lea Azar' },
          at('2026-10-12T04:00:00Z'),
          at('2026-10-12T04:01:00Z'),
        ),
      ]),
    );
    expect(button('Unread, Maya Khoury asks for a seat, 07:05')).toBeOnTheScreen();
    expect(button('Lea Azar asks for a seat, 07:00')).toBeOnTheScreen();
  });

  it('hands notificationRoute’s answer for the tapped row to the caller', async () => {
    const onOpen = jest.fn();
    await show(
      ready([
        row(
          'request.created',
          { member_name: 'Maya Khoury', request_id: REQUEST },
          at('2026-10-12T04:05:00Z'),
        ),
        row(
          'request.created',
          { member_name: 'Lea Azar', request_id: 'not-a-uuid' },
          at('2026-10-12T04:00:00Z'),
        ),
      ]),
      { onOpen },
    );
    await fireEvent.press(button('Unread, Maya Khoury asks for a seat, 07:05'));
    await fireEvent.press(button('Unread, Lea Azar asks for a seat, 07:00'));
    expect(onOpen.mock.calls).toEqual([
      [
        {
          kind: 'route',
          route: { pathname: '/request/[requestId]', params: { requestId: REQUEST } },
        },
      ],
      [{ kind: 'invalid' }],
    ]);
  });

  it('tells the caller once that the inbox was seen, not while it loads or fails', async () => {
    const onSeen = jest.fn();
    let setState: (state: InboxScreenProps['state']) => void = () => undefined;
    function Harness() {
      const [state, set] = useState<InboxScreenProps['state']>({ kind: 'loading' });
      setState = set;
      return (
        <InboxScreen
          state={state}
          now={NOW}
          campusCodes={campusCodes}
          // A new function on every render, as a route's inline arrow is (the review of B25): only the
          // screen's own guard keeps the call to one.
          onSeen={() => {
            onSeen();
          }}
          onHelp={() => undefined}
          onOpen={() => undefined}
        />
      );
    }
    await renderWithI18n(<Harness />);
    expect(onSeen).not.toHaveBeenCalled();
    const again = (state: InboxScreenProps['state']) =>
      act(async () => {
        setState(state);
        await Promise.resolve();
      });
    const failed = {
      kind: 'error',
      text: 'Something went wrong.',
      onRetry: () => undefined,
    } as const;
    await again(failed);
    expect(onSeen).not.toHaveBeenCalled();
    await again(ready([]));
    await again(ready([row('request.created', { member_name: 'Maya Khoury' }, NOW)]));
    // A refresh that fails, then succeeds: the inbox was already seen on this visit.
    await again(failed);
    await again(ready([row('request.created', { member_name: 'Lea Azar' }, NOW)]));
    expect(onSeen).toHaveBeenCalledTimes(1);
  });

  // The review of B25: the disc of each kind, teal only for good news (S0-121).
  it('draws the teal disc for an accepted invite only, the neutral one for the others', async () => {
    const plain = row('request.created', { member_name: 'Maya Khoury' }, NOW);
    const good = row('invite.accepted', { member_name: 'Rami Fares' }, NOW);
    const other = row('staff.something_new', {}, NOW);
    await show(ready([plain, good, other]));
    const fill = (id: string) =>
      StyleSheet.flatten(
        screen.getByTestId(`notification-${id}-disc`, { includeHiddenElements: true }).props[
          'style'
        ] as ViewStyle,
      ).backgroundColor;
    expect(fill(good.id)).toBe(tokens.color.ext.tealWash);
    expect(fill(plain.id)).toBe(tokens.color.sys.elevation.level3);
    expect(fill(other.id)).toBe(tokens.color.sys.elevation.level3);
  });

  it('shows the error with Try again, which runs the load again, and Get help (B26)', async () => {
    const onRetry = jest.fn();
    const onHelp = jest.fn();
    await show({ kind: 'error', text: 'Something went wrong.', onRetry }, { onHelp });
    expect(screen.getByText('Something went wrong.')).toBeOnTheScreen();
    await fireEvent.press(button('Try again'));
    expect(onRetry).toHaveBeenCalledTimes(1);
    await fireEvent.press(button('Get help'));
    expect(onHelp).toHaveBeenCalledTimes(1);
  });

  it('shows the loading placeholder after 300 ms, said as "Loading Notifications"', async () => {
    jest.useFakeTimers();
    try {
      await show({ kind: 'loading' });
      await act(async () => {
        jest.advanceTimersByTime(300);
        await Promise.resolve();
      });
      expect(screen.getByLabelText('Loading Notifications')).toBeOnTheScreen();
    } finally {
      jest.useRealTimers();
    }
  });

  describe('older pages (lane review, 15 Dec 2026: older rows were out of reach)', () => {
    const rows = () => [
      row('request.created', { member_name: 'Maya Khoury', ...toCst }, at('2026-10-12T04:00:00Z')),
    ];
    const older = (
      over: Partial<
        NonNullable<Extract<InboxScreenProps['state'], { kind: 'ready' }>['older']>
      > = {},
    ) => ({
      hasMore: true,
      loading: false,
      errorText: null,
      onLoad: jest.fn(),
      ...over,
    });

    it('asks for the older page when the list nears its end and more remain', async () => {
      const more = older();
      await show({ kind: 'ready', notifications: rows(), older: more });
      await fireEvent(screen.getByTestId('inbox.list'), 'onEndReached');
      expect(more.onLoad).toHaveBeenCalledTimes(1);
    });

    it('asks for nothing when no older rows remain, while one loads, or after it failed', async () => {
      for (const over of [
        { hasMore: false },
        { loading: true },
        { errorText: 'Something went wrong.' },
      ]) {
        const more = older(over);
        const view = await show({ kind: 'ready', notifications: rows(), older: more });
        await fireEvent(screen.getByTestId('inbox.list'), 'onEndReached');
        expect(more.onLoad).not.toHaveBeenCalled();
        await view.unmount();
      }
    });

    it('shows a placeholder row under the rows while the older page loads', async () => {
      await show({ kind: 'ready', notifications: rows(), older: older({ loading: true }) });
      expect(screen.getByTestId('inbox.older.loading')).toBeOnTheScreen();
    });

    it('shows a failed older page under the rows, with Try again and Get help', async () => {
      const more = older({ errorText: 'Something went wrong.' });
      const onHelp = jest.fn();
      await show({ kind: 'ready', notifications: rows(), older: more }, { onHelp });
      expect(screen.getByText('Maya Khoury', { exact: false })).toBeOnTheScreen();
      expect(screen.getByText('Something went wrong.')).toBeOnTheScreen();
      await fireEvent.press(button('Try again'));
      expect(more.onLoad).toHaveBeenCalledTimes(1);
      await fireEvent.press(button('Get help'));
      expect(onHelp).toHaveBeenCalledTimes(1);
    });
  });
});
