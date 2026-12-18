// The sanctions page, read side (design 06 §9.3, DS-08): find a member, read the account, preview a step. Queried by role
// and name (09 §4.10); the page shows only a name, an account state and counts, never an e-mail.
import { focusManager, QueryClient } from '@tanstack/react-query';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { consoleI18n } from '../../i18n';
import { fakeClient, ok, refused, renderPage, type Answer, type Call } from '../reports/testing';
import { SanctionsPage } from './SanctionsPage';

const t = (key: string, options?: Record<string, unknown>) => consoleI18n.t(key, options);
const USER = '3c4d5e6f-7a8b-4c9d-8e1f-2a3b4c5d6e7f';
const ACTION = '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d';
const REASON = 'Asked a rider for cash twice.';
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
const whoami = (roles: string[]) => ({
  user_id: '1b2c3d4e-5f6a-4b7c-8d9e-0a1b2c3d4e5f',
  display_name: 'Rami Haddad',
  roles,
  account_status: 'active',
  aal: 'aal2',
  mfa: { required: true, enrolled: true },
  environment: null,
  wallet_provider: null,
  flags: {},
});
function setup(
  answers: Record<string, (call: Call) => Answer>,
  path: string,
  queries?: QueryClient,
) {
  const { client, calls } = fakeClient((call) => {
    // Who the caller is only decides which controls show: a moderator unless a test says otherwise.
    const answer =
      answers[call.name] ??
      (call.name === 'admin_whoami' ? () => ok(whoami(['moderator'])) : undefined);
    if (answer === undefined) throw new Error(`unexpected call ${call.name}`);
    return answer(call);
  });
  const router = renderPage(client, routes, path, queries);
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

describe('the member read', () => {
  it('reads the member and the preview once, however often the window regains focus', async () => {
    const { named } = setup(base, memberPath);
    await screen.findByText(/Suggested next step/);
    for (let i = 0; i < 3; i++) {
      act(() => focusManager.setFocused(false));
      act(() => focusManager.setFocused(true));
    }
    await act(() => new Promise((done) => setTimeout(done, 30)));
    expect(named('admin_get_user')).toHaveLength(1);
    expect(named('admin_preview_sanction')).toHaveLength(1);
  });

  it('starts each member on the warning and shows the end of a suspension', async () => {
    const { router } = setup(
      {
        ...base,
        admin_get_user: (call) =>
          ok(
            member({
              user_id: (call.args as { p_user_id: string }).p_user_id,
              account_status: 'suspended',
              suspended_until: '2026-12-25T10:00:00+00:00',
            }),
          ),
      },
      memberPath,
    );
    await screen.findByText(t('console.sanctions.member.suspendedUntil'), { exact: false });
    fireEvent.click(radio('console.sanctions.step.suspend_30d'));
    const other = '5e6f7a8b-9c0d-4e1f-a2b3-4c5d6e7f8a9b';
    await act(() => router.navigate(`/sanctions?user=${other}`));
    await screen.findByText(t('console.sanctions.member.suspendedUntil'), { exact: false });
    expect((radio('console.sanctions.step.warn') as HTMLInputElement).checked).toBe(true);
  });

  it('says so when no member has the id, and offers no step for a deleting account', async () => {
    setup({ ...base, admin_get_user: () => refused('not_found', 404) }, memberPath);
    expect((await screen.findByRole('alert')).textContent).toBe(
      t('console.sanctions.member.notFound'),
    );
    cleanup();
    setup(
      { ...base, admin_get_user: () => ok(member({ account_status: 'deleting' })) },
      memberPath,
    );
    await screen.findByText(t('console.sanctions.member.closed'));
    expect(screen.queryByRole('radio')).toBeNull();
  });

  it('shows the server sentence when the preview is refused', async () => {
    setup({ ...base, admin_preview_sanction: () => refused('involved_party', 403) }, memberPath);
    expect(await screen.findByText(t('errors.involved_party'))).toBeTruthy();
    expect(screen.queryByRole('heading', { name: t('console.sanctions.impact.title') })).toBeNull();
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

const applied = (over: Record<string, unknown> = {}) => ({
  action_id: ACTION,
  action: 'warn',
  ends_at: null,
  status: 'active',
  trips_cancelled: 0,
  bookings_cancelled: 0,
  reports_actioned: 1,
  ...over,
});
const dialog = (name: string) => screen.getByRole('dialog', { name });
const reasonBox = () => screen.getByRole('textbox', { name: t('console.reason.label') });
const confirmIn = (title: string, label: string) =>
  within(dialog(title)).getByRole('button', { name: t(label) });
const button = (key: string) => screen.getByRole('button', { name: t(key) });

async function openStep(key: string) {
  await screen.findByText('Maya Khoury');
  await waitFor(() => expect(button(key)).toHaveProperty('disabled', false));
  fireEvent.click(button(key));
}

describe('warning', () => {
  it('sends the reason, the optional message, the reports and one request id, then says what was done', async () => {
    const { named } = setup({ ...base, admin_apply_sanction: () => ok(applied()) }, memberPath);
    await openStep('console.sanctions.button.warn');
    const title = t('console.sanctions.button.warn');
    expect(
      within(dialog(title)).getByText(t('console.sanctions.impact.reports', { count: 1 })),
    ).toBeTruthy();
    fireEvent.change(reasonBox(), { target: { value: REASON } });
    fireEvent.change(screen.getByRole('textbox', { name: t('console.reason.userMessage') }), {
      target: { value: 'Please keep it civil.' },
    });
    fireEvent.click(confirmIn(title, 'console.sanctions.confirm.warn'));
    const status = await screen.findByRole('status');
    expect(status.textContent).toContain(t('console.sanctions.done.warn'));
    expect(status.textContent).toContain(t('console.sanctions.impact.reports', { count: 1 }));
    const args = named('admin_apply_sanction')[0]?.args as Record<string, unknown>;
    expect(args).toMatchObject({
      p_user_id: USER,
      p_action: 'warn',
      p_reason: REASON,
      p_user_message: 'Please keep it civil.',
      p_report_ids: [REPORT],
    });
    expect(args['p_client_request_id']).toMatch(/^[0-9a-f-]{36}$/);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('keeps the dialog and its text when the server refuses, and replays the same request id', async () => {
    let attempts = 0;
    const { named } = setup(
      {
        ...base,
        admin_apply_sanction: () =>
          ++attempts === 1 ? refused('involved_party', 403) : ok(applied()),
      },
      memberPath,
    );
    await openStep('console.sanctions.button.warn');
    fireEvent.change(reasonBox(), { target: { value: REASON } });
    const title = t('console.sanctions.button.warn');
    fireEvent.click(confirmIn(title, 'console.sanctions.confirm.warn'));
    await screen.findByText(t('errors.involved_party'));
    expect((reasonBox() as HTMLTextAreaElement).value).toBe(REASON);
    fireEvent.click(confirmIn(title, 'console.sanctions.confirm.warn'));
    await screen.findByText(t('console.sanctions.done.warn'));
    const ids = named('admin_apply_sanction').map(
      (c) => (c.args as Record<string, unknown>)['p_client_request_id'],
    );
    expect(ids).toHaveLength(2);
    expect(ids[0]).toBe(ids[1]);
  });

  it('does not let a short reason through', async () => {
    const { named } = setup({ ...base, admin_apply_sanction: () => ok(applied()) }, memberPath);
    await openStep('console.sanctions.button.warn');
    fireEvent.change(reasonBox(), { target: { value: 'too short' } });
    expect(
      confirmIn(t('console.sanctions.button.warn'), 'console.sanctions.confirm.warn'),
    ).toHaveProperty('disabled', true);
    expect(named('admin_apply_sanction')).toHaveLength(0);
  });
});

describe('suspending and lifting', () => {
  const suspendedAnswer = applied({
    action: 'suspend_7d',
    ends_at: '2026-12-25T10:00:00+00:00',
    status: 'suspended',
    trips_cancelled: 2,
    bookings_cancelled: 3,
  });
  const standing = (id: string | null) =>
    member({
      account_status: 'suspended',
      suspended_until: '2026-12-25T10:00:00+00:00',
      active_action_id: id,
    });

  it('suspends for 7 days, reads the member again, then lifts the standing suspension', async () => {
    let account: Record<string, unknown> = member();
    const { named } = setup(
      {
        ...base,
        admin_get_user: () => ok(account),
        admin_apply_sanction: () => {
          account = standing(ACTION);
          return ok(suspendedAnswer);
        },
        admin_lift_sanction: () => {
          account = member();
          return ok({
            action_id: REPORT,
            lifts_action_id: ACTION,
            status: 'active',
            suspended_until: null,
          });
        },
      },
      `/sanctions?user=${USER}`,
    );
    await screen.findByText('Maya Khoury');
    expect(screen.queryByRole('button', { name: t('console.sanctions.lift.button') })).toBeNull();
    fireEvent.click(radio('console.sanctions.step.suspend_7d'));
    await screen.findByText(t('console.sanctions.impact.trips', { count: 2 }));
    fireEvent.click(button('console.sanctions.button.suspend_7d'));
    fireEvent.change(reasonBox(), { target: { value: REASON } });
    fireEvent.click(
      confirmIn(t('console.sanctions.button.suspend_7d'), 'console.sanctions.confirm.suspend'),
    );
    const status = await screen.findByRole('status');
    expect(status.textContent).toContain(t('console.sanctions.done.suspend'));
    expect(status.textContent).toContain(t('console.sanctions.impact.trips', { count: 2 }));
    expect(named('admin_apply_sanction')[0]?.args).toMatchObject({
      p_action: 'suspend_7d',
      p_report_ids: [],
    });

    fireEvent.click(
      await screen.findByRole('button', { name: t('console.sanctions.lift.button') }),
    );
    fireEvent.change(reasonBox(), { target: { value: 'Mistaken identity, confirmed.' } });
    fireEvent.click(confirmIn(t('console.sanctions.lift.title'), 'console.sanctions.lift.confirm'));
    await waitFor(() =>
      expect(screen.getByRole('status').textContent).toContain(
        t('console.sanctions.lift.done', { status: t('console.sanctions.status.active') }),
      ),
    );
    expect(named('admin_lift_sanction')[0]?.args).toMatchObject({
      p_moderation_action_id: ACTION,
      p_reason: 'Mistaken identity, confirmed.',
    });
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: t('console.sanctions.lift.button') })).toBeNull(),
    );
  });

  it('lifts a suspension an earlier action set, and shows a refusal in the dialog', async () => {
    let attempts = 0;
    const { named } = setup(
      {
        ...base,
        admin_get_user: () => ok(standing(ACTION)),
        admin_lift_sanction: () =>
          ++attempts === 1
            ? refused('invalid_state', 409)
            : ok({
                action_id: REPORT,
                lifts_action_id: ACTION,
                status: 'active',
                suspended_until: null,
              }),
      },
      `/sanctions?user=${USER}`,
    );
    await screen.findByText('Maya Khoury');
    fireEvent.click(button('console.sanctions.lift.button'));
    fireEvent.change(reasonBox(), { target: { value: 'Mistaken identity, confirmed.' } });
    const lift = () =>
      confirmIn(t('console.sanctions.lift.title'), 'console.sanctions.lift.confirm');
    fireEvent.click(lift());
    await screen.findByText(t('errors.invalid_state'));
    fireEvent.click(lift());
    await screen.findByText(
      t('console.sanctions.lift.done', { status: t('console.sanctions.status.active') }),
    );
    const ids = named('admin_lift_sanction').map(
      (c) => (c.args as Record<string, unknown>)['p_client_request_id'],
    );
    expect(ids[0]).toBe(ids[1]);
  });

  it('offers no lift without a standing sanction, or for an account that is not suspended', async () => {
    setup({ ...base, admin_get_user: () => ok(standing(null)) }, `/sanctions?user=${USER}`);
    await screen.findByText('Maya Khoury');
    expect(screen.queryByRole('button', { name: t('console.sanctions.lift.button') })).toBeNull();
    cleanup();
    setup(
      { ...base, admin_get_user: () => ok(member({ active_action_id: ACTION })) },
      `/sanctions?user=${USER}`,
    );
    await screen.findByText('Maya Khoury');
    expect(screen.queryByRole('button', { name: t('console.sanctions.lift.button') })).toBeNull();
  });
});

describe('one step after another', () => {
  it('names the member in the dialog, and sends the closed reports only once, with a new request id', async () => {
    const { named, router } = setup(
      { ...base, admin_apply_sanction: () => ok(applied()) },
      memberPath,
    );
    await openStep('console.sanctions.button.warn');
    const title = t('console.sanctions.button.warn');
    expect(
      within(dialog(title)).getByText(
        t('console.sanctions.dialog.target', { name: 'Maya Khoury' }),
      ),
    ).toBeTruthy();
    fireEvent.change(reasonBox(), { target: { value: REASON } });
    fireEvent.click(confirmIn(title, 'console.sanctions.confirm.warn'));
    await screen.findByRole('status');
    await waitFor(() => expect(router.state.location.search).toBe(`?user=${USER}`));

    fireEvent.click(radio('console.sanctions.step.suspend_7d'));
    await waitFor(() =>
      expect(button('console.sanctions.button.suspend_7d')).toHaveProperty('disabled', false),
    );
    fireEvent.click(button('console.sanctions.button.suspend_7d'));
    expect(
      within(dialog(t('console.sanctions.button.suspend_7d'))).queryByText(
        t('console.sanctions.impact.reports', { count: 1 }),
      ),
    ).toBeNull();
    fireEvent.change(reasonBox(), { target: { value: REASON } });
    fireEvent.click(
      confirmIn(t('console.sanctions.button.suspend_7d'), 'console.sanctions.confirm.suspend'),
    );
    await waitFor(() => expect(named('admin_apply_sanction')).toHaveLength(2));
    const [first, second] = named('admin_apply_sanction').map(
      (c) => c.args as Record<string, unknown>,
    );
    expect(first?.['p_report_ids']).toEqual([REPORT]);
    expect(second?.['p_report_ids']).toEqual([]);
    expect(second?.['p_client_request_id']).not.toBe(first?.['p_client_request_id']);
  });

  it('sends one request however fast Confirm is pressed twice', async () => {
    const { named } = setup({ ...base, admin_apply_sanction: () => ok(applied()) }, memberPath);
    await openStep('console.sanctions.button.warn');
    fireEvent.change(reasonBox(), { target: { value: REASON } });
    const confirm = confirmIn(t('console.sanctions.button.warn'), 'console.sanctions.confirm.warn');
    fireEvent.click(confirm);
    fireEvent.click(confirm);
    await screen.findByRole('status');
    expect(named('admin_apply_sanction')).toHaveLength(1);
  });

  it('drops the reports when another member is chosen', async () => {
    const { router } = setup(base, memberPath);
    await screen.findByText('Maya Khoury');
    fireEvent.click(button('console.sanctions.member.change'));
    expect(router.state.location.search).toBe('');
  });
});

describe('banning and lifting a ban (admin only)', () => {
  const admin = { admin_whoami: () => ok(whoami(['moderator', 'admin'])) };
  const banned = member({ account_status: 'banned', active_action_id: ACTION });
  const banApplied = applied({
    action: 'ban',
    status: 'banned',
    trips_cancelled: 2,
    bookings_cancelled: 3,
  });
  const word = () => t('console.sanctions.ban.word');
  const wordBox = () =>
    screen.getByRole('textbox', {
      name: t('console.reason.typeToConfirm', { word: word() }),
    });

  it('offers no ban to a moderator, and never asks the server for one', async () => {
    const { named } = setup(base, memberPath);
    await screen.findByText(/Suggested next step/);
    await waitFor(() => expect(named('admin_whoami')).toHaveLength(1));
    await act(() => new Promise((done) => setTimeout(done, 0)));
    expect(screen.queryByRole('radio', { name: t('console.sanctions.step.ban') })).toBeNull();
    expect(
      named('admin_preview_sanction').every(
        (c) => (c.args as { p_action: string }).p_action !== 'ban',
      ),
    ).toBe(true);
  });

  it('bans only after the word is typed, sends the ban once, and shows the account banned', async () => {
    let account: Record<string, unknown> = member();
    const { named } = setup(
      {
        ...base,
        ...admin,
        admin_get_user: () => ok(account),
        admin_apply_sanction: () => {
          account = banned;
          return ok(banApplied);
        },
      },
      memberPath,
    );
    await screen.findByText('Maya Khoury');
    fireEvent.click(await screen.findByRole('radio', { name: t('console.sanctions.step.ban') }));
    await screen.findByText(t('console.sanctions.impact.trips', { count: 2 }));
    expect(named('admin_preview_sanction').at(-1)?.args).toEqual({
      p_user_id: USER,
      p_action: 'ban',
    });
    fireEvent.click(button('console.sanctions.button.ban'));
    const title = t('console.sanctions.button.ban');
    expect(within(dialog(title)).getByText(t('console.sanctions.impact.ban'))).toBeTruthy();
    fireEvent.change(reasonBox(), { target: { value: REASON } });
    const confirm = confirmIn(title, 'console.sanctions.confirm.ban');
    expect(confirm).toHaveProperty('disabled', true);
    fireEvent.change(wordBox(), { target: { value: word().toLowerCase() } });
    expect(confirm).toHaveProperty('disabled', true);
    fireEvent.change(wordBox(), { target: { value: word() } });
    expect(confirm).toHaveProperty('disabled', false);
    fireEvent.click(confirm);
    fireEvent.click(confirm);
    const status = await screen.findByRole('status');
    expect(status.textContent).toContain(t('console.sanctions.done.ban'));
    expect(named('admin_apply_sanction')).toHaveLength(1);
    expect(named('admin_apply_sanction')[0]?.args).toMatchObject({
      p_user_id: USER,
      p_action: 'ban',
      p_reason: REASON,
      p_report_ids: [REPORT],
    });
    await screen.findByText(t('console.sanctions.member.closed'));
    expect(screen.queryByRole('radio')).toBeNull();
    expect(
      screen.getByRole('button', { name: t('console.sanctions.lift.ban.button') }),
    ).toBeTruthy();
  });

  it('shows a refusal such as an old sign-in in the dialog and keeps the reason and the word', async () => {
    const { named } = setup(
      { ...base, ...admin, admin_apply_sanction: () => refused('reauth_required', 401) },
      memberPath,
    );
    fireEvent.click(await screen.findByRole('radio', { name: t('console.sanctions.step.ban') }));
    await waitFor(() =>
      expect(button('console.sanctions.button.ban')).toHaveProperty('disabled', false),
    );
    fireEvent.click(button('console.sanctions.button.ban'));
    fireEvent.change(reasonBox(), { target: { value: REASON } });
    fireEvent.change(wordBox(), { target: { value: word() } });
    fireEvent.click(confirmIn(t('console.sanctions.button.ban'), 'console.sanctions.confirm.ban'));
    await screen.findByText(t('errors.reauth_required'));
    expect((reasonBox() as HTMLTextAreaElement).value).toBe(REASON);
    expect((wordBox() as HTMLInputElement).value).toBe(word());
    expect(named('admin_apply_sanction')).toHaveLength(1);
  });

  it('lifts a ban after the word is typed, then reads the account again', async () => {
    let account: Record<string, unknown> = banned;
    const { named } = setup(
      {
        ...base,
        ...admin,
        admin_get_user: () => ok(account),
        admin_lift_sanction: () => {
          account = member();
          return ok({
            action_id: REPORT,
            lifts_action_id: ACTION,
            status: 'active',
            suspended_until: null,
          });
        },
      },
      `/sanctions?user=${USER}`,
    );
    await screen.findByText(t('console.sanctions.member.closed'));
    fireEvent.click(
      await screen.findByRole('button', { name: t('console.sanctions.lift.ban.button') }),
    );
    const title = t('console.sanctions.lift.ban.title');
    fireEvent.change(reasonBox(), { target: { value: 'Mistaken identity, confirmed.' } });
    const unword = t('console.sanctions.lift.ban.word');
    const confirm = confirmIn(title, 'console.sanctions.lift.ban.confirm');
    expect(confirm).toHaveProperty('disabled', true);
    fireEvent.change(
      within(dialog(title)).getByRole('textbox', {
        name: t('console.reason.typeToConfirm', { word: unword }),
      }),
      { target: { value: unword } },
    );
    fireEvent.click(confirm);
    await waitFor(() =>
      expect(screen.getByRole('status').textContent).toContain(
        t('console.sanctions.lift.ban.done', { status: t('console.sanctions.status.active') }),
      ),
    );
    expect(named('admin_lift_sanction')[0]?.args).toMatchObject({
      p_moderation_action_id: ACTION,
      p_reason: 'Mistaken identity, confirmed.',
    });
    await screen.findByRole('radio', { name: t('console.sanctions.step.warn') });
  });

  it('offers no lift of a ban to a moderator, or without a standing action', async () => {
    const first = setup({ ...base, admin_get_user: () => ok(banned) }, `/sanctions?user=${USER}`);
    await screen.findByText(t('console.sanctions.member.closed'));
    await waitFor(() => expect(first.named('admin_whoami')).toHaveLength(1));
    await act(() => new Promise((done) => setTimeout(done, 0)));
    expect(
      screen.queryByRole('button', { name: t('console.sanctions.lift.ban.button') }),
    ).toBeNull();
    cleanup();
    const second = setup(
      { ...base, ...admin, admin_get_user: () => ok({ ...banned, active_action_id: null }) },
      `/sanctions?user=${USER}`,
    );
    await screen.findByText(t('console.sanctions.member.closed'));
    await waitFor(() => expect(second.named('admin_whoami')).toHaveLength(1));
    await act(() => new Promise((done) => setTimeout(done, 0)));
    expect(
      screen.queryByRole('button', { name: t('console.sanctions.lift.ban.button') }),
    ).toBeNull();
  });

  it('keeps the ban dialog while it is open if the role is read again without admin, then falls back', async () => {
    let roles = ['moderator', 'admin'];
    const queries = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { named } = setup(
      {
        ...base,
        admin_whoami: () => ok(whoami(roles)),
        admin_apply_sanction: () => refused('forbidden', 403),
      },
      memberPath,
      queries,
    );
    fireEvent.click(await screen.findByRole('radio', { name: t('console.sanctions.step.ban') }));
    await waitFor(() =>
      expect(button('console.sanctions.button.ban')).toHaveProperty('disabled', false),
    );
    fireEvent.click(button('console.sanctions.button.ban'));
    fireEvent.change(reasonBox(), { target: { value: REASON } });
    roles = ['moderator'];
    await act(() => queries.invalidateQueries({ queryKey: ['whoami'] }));
    const title = t('console.sanctions.button.ban');
    fireEvent.change(wordBox(), { target: { value: word() } });
    fireEvent.click(confirmIn(title, 'console.sanctions.confirm.ban'));
    await screen.findByText(t('errors.forbidden'));
    expect(named('admin_apply_sanction')[0]?.args).toMatchObject({ p_action: 'ban' });
    fireEvent.click(
      within(dialog(title)).getByRole('button', { name: t('console.reason.cancel') }),
    );
    await waitFor(() =>
      expect(screen.queryByRole('radio', { name: t('console.sanctions.step.ban') })).toBeNull(),
    );
    expect((radio('console.sanctions.step.warn') as HTMLInputElement).checked).toBe(true);
    fireEvent.click(button('console.sanctions.button.warn'));
    expect(dialog(t('console.sanctions.button.warn'))).toBeTruthy();
  });
});
