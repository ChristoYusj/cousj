// The legal document route (05 §3.2: `(public)/legal/[doc].tsx`, M66; B26): expo-router's SDK 57 helper
// renders the real route file. `/legal/<doc>` resolves the same from every state (route groups are not in
// the URL); a kind M66 does not show is M68. lib/supabase is a fake; the text is a fixture.
import { renderRouter, screen } from 'expo-router/testing-library';
import LegalDocument from '../app/(public)/legal/[doc]';
import NotFound from '../app/+not-found';
import RootLayout from '../app/_layout';
import {
  accountRow,
  config,
  fakeBootClient,
  ok,
  present,
} from '../features/boot/__tests__/boot-fakes';

// The root layout's boot gate (B24, 05 §3.1) keeps the account_state_cache in AsyncStorage: its Jest stand-in,
// as charter-route.test.tsx takes it; and a build at the config's app.min_version (1.0.0).
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('../lib/buildInfo', () => ({
  getBuildInfo: () => ({ version: '1.0.0', build: '7', commit: 'abc1234', environment: 'test' }),
}));

type Answer = { data: unknown; error: unknown; status: number };

// The gate's two reads (an onboarded, active member), then M66's own.
function mockAnswer(name: string): Answer {
  switch (name) {
    case 'get_public_config':
      return ok(config());
    case 'get_my_account_state':
      return ok(accountRow());
    case 'get_legal_document':
      return ok({
        kind: 'charter',
        version: '3',
        title: 'Fixture charter text',
        body_md: 'A fixture paragraph.',
        published_at: '2026-10-04T23:30:00Z',
      });
    default:
      throw new Error(`unexpected ${name}`);
  }
}

const mockRpc = jest.fn<{ abortSignal: () => Promise<Answer> }, [string, Record<string, unknown>]>(
  (name) => ({ abortSignal: () => Promise.resolve(mockAnswer(name)) }),
);

// The gate reads the session (a signed-in member's) and listens for its changes, through the boot fakes' auth.
const mockGateAuth = fakeBootClient(present).client.auth;
jest.mock('../lib/supabase', () => ({
  getSupabase: () => ({
    rpc: (name: string, args: Record<string, unknown>) => mockRpc(name, args),
    auth: { ...mockGateAuth, signOut: () => Promise.resolve({ error: null }) },
  }),
}));

function Home() {
  return null;
}

const ROUTES = {
  _layout: RootLayout,
  index: Home,
  '(public)/legal/[doc]': LegalDocument,
  '+not-found': NotFound,
};

describe('the legal document route (05 §3.2, M66; B26)', () => {
  it('/legal/charter opens M66 on the charter', async () => {
    const rendered = renderRouter(ROUTES, { initialUrl: '/legal/charter' });
    await Promise.resolve(rendered);
    expect(await screen.findByRole('header', { name: 'Fixture charter text' })).toBeOnTheScreen();
    expect(rendered.getPathname()).toBe('/legal/charter');
    expect(mockRpc).toHaveBeenCalledWith('get_legal_document', { p_kind: 'charter' });
  });

  it('/legal/wallet_terms is M68: M66 shows only charter, privacy_notice and licences', async () => {
    mockRpc.mockClear();
    const rendered = renderRouter(ROUTES, { initialUrl: '/legal/wallet_terms' });
    await Promise.resolve(rendered);
    expect(await screen.findByRole('button', { name: 'Go to Home' })).toBeOnTheScreen();
    expect(mockRpc.mock.calls.map(([name]) => name)).not.toContain('get_legal_document');
  });
});
