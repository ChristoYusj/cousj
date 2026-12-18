// The sanctions page, read side (design 06 §9.3, DS-08): find a member, read the account, preview a step. Queried by role
// and name (09 §4.10); the page shows only a name, an account state and counts, never an e-mail.
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { consoleI18n } from '../../i18n';
import { fakeClient, ok, refused, renderPage, type Answer, type Call } from '../reports/testing';
import { SanctionsPage } from './SanctionsPage';

const t = (key: string, options?: Record<string, unknown>) => consoleI18n.t(key, options);
const USER = '3c4d5e6f-7a8b-4c9d-8e1f-2a3b4c5d6e7f';
const REPORT = '7a1d0c3e-5b2f-4c1a-9e8d-1f2a3b4c5d6e';
const routes = [{ path: '/sanctions', Component: SanctionsPage }];

const member = (over: Record<string, unknown> = {}) => ({
  user_id: USER,
  display_name: 'Maya Khoury',
  account_status: 'active',
  suspended_until: null,
  email: 'maya@demo.usj.test',
  ...over,
});
const preview = (over: Record<string, unknown> = {}) => ({
  trips_cancelled: 2,
  bookings_cancelled: 3,
  passengers_affected: 2,
  series_affected: 1,
  held_amount_returned_minor: 0,
  suggested: 'suspend_7d',
  ...over,
});
function setup(answers: Record<string, (call: Call) => Answer>, path: string) {
  const { client, calls } = fakeClient((call) => {
    const answer = answers[call.name];
    if (answer === undefined) throw new Error(`unexpected call ${call.name}`);
    return answer(call);
  });
  const router = renderPage(client, routes, path);
  return { calls, router, named: (name: string) => calls.filter((c) => c.name === name) };
}

const base = {
  admin_get_user: () => ok(member()),
  admin_preview_sanction: () => ok(preview()),
};
const memberPath = `/sanctions?user=${USER}&report=${REPORT}`;
const radio = (key: string) => screen.getByRole('radio', { name: t(key) });

afterEach(cleanup);

describe('finding a member', () => {
  it('searches by name, lists the hits and opens the chosen member', async () => {
    const { named, router } = setup(
      {
        ...base,
        admin_search_users: () =>
          ok({
            rows: [{ user_id: USER, display_name: 'Maya Khoury', account_status: 'active' }],
            more_results: true,
          }),
      },
      `/sanctions?report=${REPORT}`,
    );
    expect(screen.getByRole('heading', { name: t('console.sanctions.title') })).toBeTruthy();
    fireEvent.change(screen.getByRole('textbox', { name: t('console.sanctions.search.query') }), {
      target: { value: 'Maya' },
    });
    fireEvent.click(screen.getByRole('button', { name: t('console.sanctions.search.submit') }));
    const hit = await screen.findByRole('button', {
      name: t('console.sanctions.search.choose', { name: 'Maya Khoury' }),
    });
    expect(named('admin_search_users')[0]?.args).toEqual({ p_mode: 'name', p_query: 'Maya' });
    expect(screen.getByText(t('console.sanctions.search.more'))).toBeTruthy();
    fireEvent.click(hit);
    await screen.findByText('Maya Khoury');
    expect(router.state.location.search).toBe(`?report=${REPORT}&user=${USER}`);
  });

  it('shows the search again for a user that is not an id, and says when nothing matches', async () => {
    const { named } = setup(
      { ...base, admin_search_users: () => ok({ rows: [], more_results: false }) },
      '/sanctions?user=not-an-id',
    );
    expect(named('admin_get_user')).toHaveLength(0);
    fireEvent.change(screen.getByRole('combobox', { name: t('console.sanctions.search.mode') }), {
      target: { value: 'email' },
    });
    fireEvent.change(screen.getByRole('textbox', { name: t('console.sanctions.search.query') }), {
      target: { value: 'nobody@demo.usj.test' },
    });
    fireEvent.click(screen.getByRole('button', { name: t('console.sanctions.search.submit') }));
    await screen.findByText(t('console.sanctions.search.none'));
    expect(named('admin_search_users')[0]?.args).toEqual({
      p_mode: 'email',
      p_query: 'nobody@demo.usj.test',
    });
  });
});

describe('the member and the preview', () => {
  it('shows the account, the ladder hint and what each step does; never an e-mail', async () => {
    const { named } = setup(base, memberPath);
    await screen.findByText('Maya Khoury');
    expect(
      screen.getByText(
        t('console.sanctions.member.account', { status: t('console.sanctions.status.active') }),
      ),
    ).toBeTruthy();
    expect(screen.queryByText(/demo\.usj\.test/)).toBeNull();
    expect(await screen.findByText(/Suggested next step: Suspension, 7 days/)).toBeTruthy();
    expect(named('admin_preview_sanction')[0]?.args).toEqual({ p_user_id: USER, p_action: 'warn' });
    expect(screen.getByText(t('console.sanctions.impact.warn'))).toBeTruthy();

    fireEvent.click(radio('console.sanctions.step.suspend_7d'));
    await screen.findByText(t('console.sanctions.impact.trips', { count: 2 }));
    expect(screen.getByText(t('console.sanctions.impact.bookings', { count: 3 }))).toBeTruthy();
    expect(screen.getByText(t('console.sanctions.impact.passengers', { count: 2 }))).toBeTruthy();
    expect(screen.getByText(t('console.sanctions.impact.series', { count: 1 }))).toBeTruthy();
    expect(screen.getByText(t('console.sanctions.impact.reports', { count: 1 }))).toBeTruthy();
    expect(named('admin_preview_sanction')[1]?.args).toEqual({
      p_user_id: USER,
      p_action: 'suspend_7d',
    });
  });

  it('offers no step for a banned account, and a refused read shows the server sentence', async () => {
    setup({ ...base, admin_get_user: () => ok(member({ account_status: 'banned' })) }, memberPath);
    await screen.findByText(t('console.sanctions.member.closed'));
    expect(screen.queryByRole('radio')).toBeNull();
    cleanup();
    setup({ admin_get_user: () => refused('forbidden', 403) }, memberPath);
    expect((await screen.findByRole('alert')).textContent).toBe(t('errors.forbidden'));
  });
});

describe('the report links', () => {
  it('counts only well-formed, distinct report ids, at most 20, as what the step would close', async () => {
    const ids = Array.from(
      { length: 22 },
      (_, i) => `7a1d0c3e-5b2f-4c1a-9e8d-1f2a3b4c5d${String(i).padStart(2, '0')}`,
    );
    const query = ['x', REPORT, REPORT, ...ids].map((id) => `report=${id}`).join('&');
    setup(base, `/sanctions?user=${USER}&${query}`);
    expect(
      await screen.findByText(t('console.sanctions.impact.reports', { count: 20 })),
    ).toBeTruthy();
  });
});
