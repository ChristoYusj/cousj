// M29 for the driver, wired to the insert quote (B33; 05 M29 Writes and States; 03 §4.5; B15 part 5b): the
// requester's stop and what it changes come from trip-quote's insert mode; until the quote is in, the line
// says so and Accept waits; a refused quote shows its error and Try again; Accept sends the shown quote's id,
// with ack_late_risk only after "Accept anyway"; route_changed or quote_expired asks for a new quote and says the
// trip changed (S-STALE). Fakes only, fictitious
// personas.
import type { InsertQuote, RpcResult } from '@cousj/api-client';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { renderWithI18n, visibleTexts } from '../../../test/render';
import type { AppError } from '../../../lib/errors';
import { RequestAnswer, type AcceptWithQuote, type RequestToQuote } from '..';
import type { InsertQuoter } from '../insert-quote';

const NOUR: RequestToQuote = {
  kind: 'request',
  id: 'req-2',
  otherMember: { name: 'Nour Saliba', verified: false },
  trip: {
    departureAt: '2026-10-12T04:20:00Z',
    campusCode: 'CST',
    campus: 'CST Mar Roukoz',
    direction: 'to_campus',
  },
  stopLabel: 'Jal el Dib, near the school',
  promiseAt: '2026-10-12T04:55:00Z',
};

const FUTURE = '2999-01-01T00:00:00Z';
const QUOTE: InsertQuote = {
  quoteId: 'q-1',
  expiresAt: FUTURE,
  routeVersion: 2,
  detourS: 180,
  detourM: 1200,
  newStopEtaAt: '2026-10-12T04:31:00Z',
  campusEtaAt: '2026-10-12T04:52:00Z',
  breaksPromise: false,
  lateByS: 0,
  estimated: false,
  route: '_p~iF~ps|U',
  stops: [],
};
const LATE: InsertQuote = {
  ...QUOTE,
  quoteId: 'q-late',
  detourS: 360,
  campusEtaAt: '2026-10-12T04:58:00Z',
  breaksPromise: true,
  lateByS: 180,
};

function deferred() {
  const asks: { answer(r: RpcResult<InsertQuote>): void }[] = [];
  const quoter: InsertQuoter = () => new Promise((resolve) => asks.push({ answer: resolve }));
  return { quoter, asks };
}
/** The i-th entry, which the test has made sure exists. */
function nth<T>(list: readonly T[], i: number): T {
  const item = list[i];
  if (item === undefined) throw new Error(`no entry ${String(i)}`);
  return item;
}

const ok = (quote: InsertQuote): RpcResult<InsertQuote> => ({ data: quote, error: null });
const STALE = 'This trip changed while you were looking. Here is the latest version.';
const button = (name: string) => screen.getByRole('button', { name });

async function open(
  accept: jest.Mock<Promise<AppError | null>, [AcceptWithQuote]> = jest.fn<
    Promise<AppError | null>,
    [AcceptWithQuote]
  >(() => Promise.resolve(null)),
) {
  const { quoter, asks } = deferred();
  const onDecline = jest.fn();
  await renderWithI18n(
    <RequestAnswer request={NOUR} quoter={quoter} accept={accept} onDecline={onDecline} />,
  );
  return { asks, accept, onDecline };
}

describe('M29 with the insert quote (B33)', () => {
  it('says the detour is being worked out, and Accept waits for the quote', async () => {
    const { asks, accept, onDecline } = await open();
    expect(screen.getByText('Working out your detour')).toBeOnTheScreen();
    expect(button('Accept')).toBeDisabled();
    await fireEvent.press(button('Accept'));
    expect(accept).not.toHaveBeenCalled();
    await fireEvent.press(button('Decline'));
    expect(onDecline).toHaveBeenCalledTimes(1);
    expect(asks).toHaveLength(1);
  });

  it('shows the quote’s numbers and accepts with its id', async () => {
    const { asks, accept } = await open();
    await act(() => {
      nth(asks, 0).answer(ok(QUOTE));
    });
    expect(visibleTexts()).toContain('Adds 3 min · at CST 07:52, your promise 07:55');
    expect(screen.queryByText('Working out your detour')).toBeNull();
    await fireEvent.press(button('Accept'));
    expect(accept).toHaveBeenCalledWith({ routeQuoteId: 'q-1', ackLateRisk: false });
  });

  it('asks "Accept anyway?" for a late stop and only then acknowledges the risk', async () => {
    const { asks, accept } = await open();
    await act(() => {
      nth(asks, 0).answer(ok(LATE));
    });
    expect(visibleTexts()).toContain('3 min after your promise (07:55)');
    await fireEvent.press(button('Accept'));
    expect(accept).not.toHaveBeenCalled();
    await fireEvent.press(button('Accept anyway'));
    expect(accept).toHaveBeenCalledWith({ routeQuoteId: 'q-late', ackLateRisk: true });
  });

  it('shows a refused quote’s error, Accept stays off, and Try again asks again', async () => {
    const { asks } = await open();
    await act(() => {
      nth(asks, 0).answer({
        data: null,
        error: { code: 'seat_unavailable', params: {}, hint: 'errors.seat_unavailable' },
      });
    });
    expect(screen.queryByText('Working out your detour')).toBeNull();
    expect(button('Accept')).toBeDisabled();
    await fireEvent.press(button('Try again'));
    expect(asks).toHaveLength(2);
    expect(screen.getByText('Working out your detour')).toBeOnTheScreen();
  });

  it.each(['route_changed', 'quote_expired'] as const)(
    'on %s asks for a new quote, says the trip changed, and the next Accept sends the new one',
    async (code) => {
      const accept = jest
        .fn<Promise<AppError | null>, [AcceptWithQuote]>()
        .mockResolvedValueOnce({ code, params: {} })
        .mockResolvedValueOnce(null);
      const { asks } = await open(accept);
      await act(() => {
        nth(asks, 0).answer(ok(QUOTE));
      });
      await fireEvent.press(button('Accept'));
      expect(asks).toHaveLength(2);
      expect(screen.getByText(STALE)).toBeOnTheScreen();
      await act(() => {
        nth(asks, 1).answer(ok({ ...QUOTE, quoteId: 'q-2', detourS: 240 }));
      });
      expect(visibleTexts()).toContain('Adds 4 min · at CST 07:52, your promise 07:55');
      await fireEvent.press(button('Accept'));
      expect(accept).toHaveBeenLastCalledWith({ routeQuoteId: 'q-2', ackLateRisk: false });
    },
  );

  it('shows any other refusal of the accept until the next Accept, and sends once while it runs', async () => {
    let finish: (e: AppError | null) => void = () => undefined;
    const accept = jest.fn<Promise<AppError | null>, [AcceptWithQuote]>(
      () => new Promise<AppError | null>((resolve) => (finish = resolve)),
    );
    const { asks } = await open(accept);
    await act(() => {
      nth(asks, 0).answer(ok(QUOTE));
    });
    await fireEvent.press(button('Accept'));
    await fireEvent.press(button('Accept'));
    expect(accept).toHaveBeenCalledTimes(1);
    await act(() => {
      finish({ code: 'invalid_state', params: {} });
    });
    expect(asks).toHaveLength(1);
    expect(screen.queryByText(STALE)).toBeNull();
    expect(screen.getByRole('alert')).toHaveTextContent(
      "This can't be done any more. Refresh and try again.",
    );
    await fireEvent.press(button('Accept'));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('reads an accept port that throws as unknown, never as done', async () => {
    const accept = jest.fn<Promise<AppError | null>, [AcceptWithQuote]>(() =>
      Promise.reject(new Error('boom')),
    );
    const { asks } = await open(accept);
    await act(() => {
      nth(asks, 0).answer(ok(QUOTE));
    });
    await fireEvent.press(button('Accept'));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Something went wrong. Try again, or contact help with code M29-accept.',
    );
    expect(button('Accept')).toBeEnabled();
  });

  it('a stale accept answer after the screen has gone asks for nothing', async () => {
    let finish: (e: AppError | null) => void = () => undefined;
    const accept = jest.fn<Promise<AppError | null>, [AcceptWithQuote]>(
      () => new Promise<AppError | null>((resolve) => (finish = resolve)),
    );
    const view = await open(accept);
    await act(() => {
      nth(view.asks, 0).answer(ok(QUOTE));
    });
    await fireEvent.press(button('Accept'));
    await screen.unmount();
    await act(() => {
      finish({ code: 'route_changed', params: {} });
    });
    expect(view.asks).toHaveLength(1);
  });

  it('announces the quote’s state and the stale line to a screen reader', async () => {
    await open();
    expect(screen.getByTestId('request-detail-quote-state')).toHaveProp(
      'accessibilityLiveRegion',
      'polite',
    );
    expect(screen.getByTestId('request-detail-stale')).toHaveProp(
      'accessibilityLiveRegion',
      'polite',
    );
  });
});
