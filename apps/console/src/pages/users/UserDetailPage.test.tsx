// C05 Users, detail (design 06 §9.5): the blocks of one member as label and value rows: identity, verified,
// attestations, reports, reliability, blocks and staff roles. One read (it is audited as user.view). The e-mail shows
// only when the server sent it (admin), never a member role, a place or a trip list. Queried by role and name.
import { act, cleanup, render, screen, within } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { focusManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, describe, expect, it } from 'vitest';
import { ConsoleClientProvider } from '../../api/client-context';
import { consoleI18n } from '../../i18n';
import { fakeClient, ok, refused, renderPage, type Answer, type Call } from '../reports/testing';
import { UserDetailPage } from './UserDetailPage';

const ID = '00000000-0000-4000-8000-0000000000a1';
const detail = {
  user_id: ID,
  display_name: 'Maya Khoury',
  faculty: 'Faculty of Engineering',
  account_status: 'suspended',
  suspended_until: '2026-12-25T09:00:00+00:00',
  active_action_id: null,
  member_since: '2026-09-14',
  last_sign_in: '2026-12-17',
  verified: true,
  verified_on: '2026-10-02',
  attestations: {
    age_18_plus: '2026-09-14',
    driving: null,
    charter: { version: 'v1', on: '2026-09-15' },
  },
  reports: { received: 2, filed: 1 },
  reliability: { window_months: 12, no_shows: 1, late_cancellations: 3 },
  blocks: { system_cancellations: 4 },
  staff_roles: ['moderator'],
};

function setup(answer: (call: Call) => Answer = () => ok(detail), path = `/users/${ID}`) {
  const { client, calls } = fakeClient(answer);
  renderPage(
    client,
    [
      { path: '/users/:id', element: <UserDetailPage /> },
      { path: '/users', element: null },
    ],
    path,
  );
  return { calls };
}

afterEach(cleanup);

const block = (name: string) => screen.findByRole('region', { name });

describe('UserDetailPage', () => {
  it('reads the member once, as admin_get_user, and names them', async () => {
    const { calls } = setup();
    expect((await screen.findByRole('heading', { level: 1 })).textContent).toBe('Maya Khoury');
    expect(calls).toEqual([{ name: 'admin_get_user', args: { p_user_id: ID } }]);
  });

  it('shows the identity: faculty, account state with the end of a suspension, since and last sign-in', async () => {
    setup();
    const identity = await block('Identity');
    expect(within(identity).getByText('Faculty of Engineering')).toBeTruthy();
    expect(within(identity).getByText('Suspended')).toBeTruthy();
    expect(within(identity).getByText(/25 Dec 2026/)).toBeTruthy();
    expect(within(identity).getByText('14 Sep 2026')).toBeTruthy();
    expect(within(identity).getByText('17 Dec 2026')).toBeTruthy();
  });

  it('says "Not given" for a missing faculty and "Never" for no sign-in, and shows no e-mail row', async () => {
    setup(() => ok({ ...detail, faculty: null, last_sign_in: null }));
    const identity = await block('Identity');
    expect(within(identity).getByText('Not given')).toBeTruthy();
    expect(within(identity).getByText('Never')).toBeTruthy();
    expect(within(identity).queryByText('E-mail')).toBeNull();
  });

  it('shows the e-mail only when the server sent it', async () => {
    setup(() => ok({ ...detail, email: 'maya@usj.test' }));
    const identity = await block('Identity');
    expect(within(identity).getByText('E-mail')).toBeTruthy();
    expect(within(identity).getByText('maya@usj.test')).toBeTruthy();
  });

  it('shows "Verified since" with the date, or "No completed trip yet"', async () => {
    setup();
    expect(within(await block('Verified')).getByText('Verified since 2 Oct 2026')).toBeTruthy();
    cleanup();
    setup(() => ok({ ...detail, verified: false, verified_on: null }));
    expect(within(await block('Verified')).getByText('No completed trip yet')).toBeTruthy();
  });

  it('shows each attestation with its date or "Not given", and the charter version', async () => {
    setup();
    const attestations = await block('Attestations');
    expect(within(attestations).getByText('14 Sep 2026')).toBeTruthy();
    expect(within(attestations).getByText('Version v1, accepted 15 Sep 2026')).toBeTruthy();
    expect(within(attestations).getByText('Not given')).toBeTruthy();
  });

  it('shows the counts of reports, reliability (with its window) and blocks', async () => {
    setup();
    const reports = await block('Reports');
    expect(within(reports).getByText('Received')).toBeTruthy();
    expect(within(reports).getByText('2')).toBeTruthy();
    const reliability = await block('Reliability');
    expect(within(reliability).getByText('Last 12 months')).toBeTruthy();
    expect(within(reliability).getByText('3')).toBeTruthy();
    expect(within(await block('Blocks')).getByText('4')).toBeTruthy();
  });

  it('shows the staff roles, or says there is none', async () => {
    setup();
    expect(within(await block('Staff roles')).getByText('Moderator')).toBeTruthy();
    cleanup();
    setup(() => ok({ ...detail, staff_roles: [] }));
    expect(within(await block('Staff roles')).getByText('No staff role')).toBeTruthy();
  });

  it('links to the sanctions page for this member, and back to the search', async () => {
    setup();
    const link = await screen.findByRole('link', { name: 'Warn, suspend or ban this member' });
    expect(link.getAttribute('href')).toBe(`/sanctions?user=${ID}`);
    expect(
      screen.getByRole('link', { name: 'Back to the member search' }).getAttribute('href'),
    ).toBe('/users');
  });

  it('says no member has this id on not_found', async () => {
    setup(() => refused('not_found', 404));
    expect((await screen.findByRole('alert')).textContent).toBe('No member has this id.');
  });

  it('shows the console sentence on another refusal, and no blocks', async () => {
    setup(() => refused('forbidden', 403));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Identity' })).toBeNull();
  });

  it('reads nothing for an address that is not an id', async () => {
    const { calls } = setup(() => ok(detail), '/users/not-an-id');
    expect((await screen.findByRole('alert')).textContent).toBe('No member has this id.');
    expect(calls).toEqual([]);
  });

  it('does not read the member again when the window is focused again, even after a refusal', async () => {
    const { calls } = setup(() => refused('rate_limited', 429));
    await screen.findByRole('alert');
    act(() => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(calls).toHaveLength(1);
  });

  it('does not read the member again on coming back to the same page', async () => {
    const { client, calls } = fakeClient(() => ok(detail));
    const router = renderPage(
      client,
      [
        { path: '/users/:id', element: <UserDetailPage /> },
        { path: '/users', element: null },
      ],
      `/users/${ID}`,
    );
    await screen.findByRole('heading', { level: 1 });
    await act(() => router.navigate('/users'));
    await act(() => router.navigate(`/users/${ID}`));
    await screen.findByRole('heading', { level: 1 });
    expect(calls).toHaveLength(1);
  });

  it('does not retry a refused read, with the console\u2019s own query defaults', async () => {
    const { client, calls } = fakeClient(() => refused('forbidden', 403));
    const router = createMemoryRouter([{ path: '/users/:id', element: <UserDetailPage /> }], {
      initialEntries: [`/users/${ID}`],
    });
    const queries = new QueryClient({ defaultOptions: { queries: { retry: 1 } } });
    render(
      <QueryClientProvider client={queries}>
        <I18nextProvider i18n={consoleI18n}>
          <ConsoleClientProvider client={client}>
            <RouterProvider router={router} />
          </ConsoleClientProvider>
        </I18nextProvider>
      </QueryClientProvider>,
    );
    await screen.findByRole('alert');
    await new Promise((resolve) => setTimeout(resolve, 1300));
    expect(calls).toHaveLength(1);
  });
});
