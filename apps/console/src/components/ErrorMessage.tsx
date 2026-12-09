// The console's error sentence (design 06 §8.2): an RPC's `message` code becomes `errors.<code>` of
// @cousj/i18n's catalogue, as the app words it (05 §4.4). A code this build has no sentence for reads as
// `errors.unknown` with the caller's reference and nothing the server sent, and so does a code whose
// sentence needs a value the console is not given. `edge_blocked` (a WAF's block, 01 §7.4) shows the support
// ID, or no ID when the block page gave none or gave one that is not an ID, and no Retry. Deciding that an
// answer is a block page (not JSON, or text/html) belongs to the console's fetch layer, and the GlitchTip
// event to its error reporting; both come with their steps.
import { tk } from '@cousj/i18n';
import { useTranslation } from 'react-i18next';

const UNKNOWN = tk('errors.unknown');
const EDGE_BLOCKED = tk('errors.edge_blocked');
const EDGE_BLOCKED_NO_ID = tk('errors.edge_blocked.no_id');

// The support ID comes from a page that is not ours: digits, letters and dashes only, or it is not shown
// (the app's rule, apps/mobile/src/lib/errors.ts).
const SUPPORT_ID = /^[A-Za-z0-9-]{1,64}$/;

// `errors.<code>.<case>` is a case's sentence (05 §4.4), not a code: a code whose part before a dot has
// its own sentence (`edge_blocked.no_id`) reads as unknown, as the app's errorText answers it.
function isCase(code: string, exists: (key: string) => boolean): boolean {
  for (let dot = code.indexOf('.'); dot !== -1; dot = code.indexOf('.', dot + 1)) {
    if (exists(`errors.${code.slice(0, dot)}`)) return true;
  }
  return false;
}

export interface ErrorMessageProps {
  /** The RPC's `message` code, or one of the console's own codes (`edge_blocked`). */
  code: string;
  /** The caller's reference (the request id), shown with an unknown code. */
  reference: string;
  /** The block page's support ID, for `edge_blocked` only. */
  supportId?: string;
}

export function ErrorMessage({ code, reference, supportId }: ErrorMessageProps) {
  const { t, i18n } = useTranslation();
  let text: string;
  if (code === 'edge_blocked') {
    text =
      supportId !== undefined && SUPPORT_ID.test(supportId)
        ? t(EDGE_BLOCKED, { supportId })
        : t(EDGE_BLOCKED_NO_ID);
  } else {
    const key = `errors.${code}`;
    const sentence =
      code !== 'unknown' && i18n.exists(key) && !isCase(code, (k) => i18n.exists(k))
        ? t(key)
        : null;
    // A sentence that names a value (`{{minutes}}`) is filled by the app from the error's details (05 §4.4);
    // the console is given none, so it reads as unknown rather than show a raw placeholder.
    text =
      sentence !== null && !sentence.includes('{{') ? sentence : t(UNKNOWN, { ref: reference });
  }
  return (
    <div
      role="alert"
      className="rounded-md border border-destructive px-4 py-3 text-sm text-foreground"
    >
      {text}
    </div>
  );
}
