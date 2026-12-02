// get_legal_document(kind)'s answer (B24; 02 §6.1.8; 05 M06, M66): the newest published text of one kind, to a
// signed-in member only (Q84 b). Built by 20261128100000_b24b_account_state.sql. A malformed answer is null.
import { z } from 'zod';

/** The kinds get_legal_document accepts (the legal_document_kind enum, in its order). */
export const LEGAL_DOCUMENT_KINDS = [
  'charter',
  'privacy_notice',
  'live_location_notice',
  'wallet_terms',
  'licences',
] as const;

export type LegalDocumentKind = (typeof LEGAL_DOCUMENT_KINDS)[number];

/** One published legal text. The body is the stored Markdown; the screen renders it. */
export interface LegalDocument {
  kind: LegalDocumentKind;
  version: string;
  title: string;
  bodyMd: string;
  publishedAt: string;
}

const schema = z.object({
  kind: z.enum(LEGAL_DOCUMENT_KINDS),
  version: z.string().min(1),
  title: z.string().min(1),
  body_md: z.string().min(1),
  published_at: z.iso.datetime({ offset: true }),
});

export function parseLegalDocument(answer: unknown): LegalDocument | null {
  const parsed = schema.safeParse(answer);
  if (!parsed.success) return null;
  const d = parsed.data;
  return {
    kind: d.kind,
    version: d.version,
    title: d.title,
    bodyMd: d.body_md,
    publishedAt: d.published_at,
  };
}
