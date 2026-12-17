// M66's route (05 §3.2 `(public)/legal/[doc]`, §5 M66): what the route file re-exports. It takes only the
// kinds M66 shows, charter, privacy_notice and licences; any other `doc` is M68. `(public)` has no guard,
// so it first reads whether a session exists: signed in, it reads get_legal_document(doc) (queries.ts) and
// shows it; with no session it never calls the RPC (02 DM-2: anon gets 42501) and shows M68 until the copy
// bundled in the app exists (05 M66's amendment of Sat 28 Nov 2026; answer sheet item 7). `not_found` (no
// text of the kind published) is M68 too (05 M68); any other failure is S-ERR with its mapped line.
import { tk } from '@cousj/i18n';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { errorText } from '../../../lib/errors';
import { NotFoundRoute } from '../../boot';
import { useHasSession, useLegalDocument } from '../queries';
import { LegalDocumentScreen, type LegalDocumentState } from './LegalDocumentScreen';

/** The kinds M66 shows (05 §5 M66), with the name each goes by before its text loads. */
const NAMES = {
  charter: tk('legal.doc.charter'),
  privacy_notice: tk('legal.doc.privacy_notice'),
  licences: tk('legal.doc.licences'),
} as const;

type ViewerKind = keyof typeof NAMES;

/** The reference errors.unknown shows: this screen's id, until a request id exists (05 §4.4). */
const REF = 'M66';

function viewerKind(doc: unknown): ViewerKind | null {
  return typeof doc === 'string' && Object.hasOwn(NAMES, doc) ? (doc as ViewerKind) : null;
}

/** Back, or to the index when the page was opened first (a deep link). */
function useBack(): () => void {
  const router = useRouter();
  return () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };
}

function SignedInViewer({ kind }: { kind: ViewerKind }) {
  const { t } = useTranslation();
  const router = useRouter();
  const onBack = useBack();
  const { query, retry } = useLegalDocument(kind);
  if (query.status === 'error' && query.error.code === 'not_found') return <NotFoundRoute />;
  let state: LegalDocumentState;
  if (query.status === 'ready') state = { status: 'ready', document: query.document };
  else if (query.status === 'loading') state = { status: 'loading' };
  else {
    const { key, params } = errorText(query.error, REF);
    state = { status: 'error', text: t(key, params) };
  }
  return (
    <LegalDocumentScreen
      name={t(NAMES[kind])}
      state={state}
      onBack={onBack}
      onRetry={retry}
      onHelp={() => router.push('/help')}
    />
  );
}

export function LegalDocumentRoute() {
  const { t } = useTranslation();
  const router = useRouter();
  const onBack = useBack();
  const { doc } = useLocalSearchParams<{ doc?: string | string[] }>();
  const kind = viewerKind(doc);
  const session = useHasSession(kind !== null);
  if (kind === null || session === false) return <NotFoundRoute />;
  if (session === null) {
    return (
      <LegalDocumentScreen
        name={t(NAMES[kind])}
        state={{ status: 'loading' }}
        onBack={onBack}
        onRetry={() => undefined}
        onHelp={() => router.push('/help')}
      />
    );
  }
  return <SignedInViewer key={kind} kind={kind} />;
}
