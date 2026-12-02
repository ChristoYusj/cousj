// The legal document route (05 §3.2: `(public)/legal/[doc].tsx`, M66; B26): expo-router's SDK 57 helper
// renders the real route file. `/legal/<doc>` resolves the same from every state (route groups are not in
// the URL); a kind M66 does not show is M68. lib/supabase is a fake; the text is a fixture.
import { renderRouter, screen } from 'expo-router/testing-library';
import LegalDocument from '../app/(public)/legal/[doc]';
import NotFound from '../app/+not-found';
import RootLayout from '../app/_layout';

type Answer = { data: unknown; error: unknown; status: number };

const mockRpc = jest.fn<{ abortSignal: () => Promise<Answer> }, [string, Record<string, unknown>]>(
  () => ({
    abortSignal: () =>
      Promise.resolve({
        data: {
          kind: 'charter',
          version: '3',
          title: 'Fixture charter text',
          body_md: 'A fixture paragraph.',
          published_at: '2026-10-04T23:30:00Z',
        },
        error: null,
        status: 200,
      }),
  }),
);

jest.mock('../lib/supabase', () => ({
  getSupabase: () => ({
    rpc: (name: string, args: Record<string, unknown>) => mockRpc(name, args),
    auth: { getSession: () => Promise.resolve({ data: { session: { user: {} } } }) },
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
    expect(mockRpc).not.toHaveBeenCalled();
  });
});
