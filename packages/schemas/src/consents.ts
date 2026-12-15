// list_my_consents()'s answer (B43 part a; 05 M59; 08 §20.8): the caller's consents, one entry per purpose in
// the order the page shows them, each with the latest row's state, version and time and the purpose's current
// version (null while no text of it is published). Built by 20261215120000_b43_list_my_consents.sql. A
// malformed answer, a repeated purpose or an entry whose state, version and up_to_date disagree is null.
import { z } from 'zod';

/** The consent purposes (the consent_purpose enum, in its order). */
export const CONSENT_PURPOSES = [
  'charter',
  'privacy_notice',
  'location_pin',
  'live_location',
  'notifications',
  'wallet_terms',
] as const;

export type ConsentPurpose = (typeof CONSENT_PURPOSES)[number];

/** One purpose's consent as the caller last left it. */
export interface Consent {
  purpose: ConsentPurpose;
  /** The latest row: a grant, a withdrawal, or none at all. */
  state: 'granted' | 'withdrawn' | 'none';
  /** The latest row's text version and time; null with no row. */
  version: string | null;
  at: string | null;
  /** The purpose's current text version; null while none is published. */
  currentVersion: string | null;
  /** True only when the latest row grants the current version. */
  upToDate: boolean;
}

const entry = z.object({
  purpose: z.enum(CONSENT_PURPOSES),
  state: z.enum(['granted', 'withdrawn', 'none']),
  version: z.string().min(1).nullable(),
  at: z.iso.datetime({ offset: true }).nullable(),
  current_version: z.string().min(1).nullable(),
  up_to_date: z.boolean(),
});

export function parseConsents(answer: unknown): Consent[] | null {
  const parsed = z.array(entry).safeParse(answer);
  if (!parsed.success) return null;
  const seen = new Set<ConsentPurpose>();
  const consents: Consent[] = [];
  for (const e of parsed.data) {
    const hasRow = e.state !== 'none';
    const current =
      e.state === 'granted' && e.current_version !== null && e.version === e.current_version;
    if (
      seen.has(e.purpose) ||
      hasRow !== (e.version !== null) ||
      hasRow !== (e.at !== null) ||
      e.up_to_date !== current
    ) {
      return null;
    }
    seen.add(e.purpose);
    consents.push({
      purpose: e.purpose,
      state: e.state,
      version: e.version,
      at: e.at,
      currentVersion: e.current_version,
      upToDate: e.up_to_date,
    });
  }
  return consents;
}

/** The purposes record_consent takes (the charter and the notice go through accept_legal_document). */
export const OPTIONAL_CONSENT_PURPOSES = [
  'location_pin',
  'notifications',
  'live_location',
  'wallet_terms',
] as const;

export type OptionalConsentPurpose = (typeof OPTIONAL_CONSENT_PURPOSES)[number];

/** record_consent()'s answer (B24, 03 §4.1): what was asked and whether a row was recorded. */
export interface ConsentChange {
  purpose: OptionalConsentPurpose;
  action: 'grant' | 'withdraw';
  /** False when nothing changed (a repeat). */
  recorded: boolean;
}

const change = z.object({
  purpose: z.enum(OPTIONAL_CONSENT_PURPOSES),
  action: z.enum(['grant', 'withdraw']),
  recorded: z.boolean(),
});

export function parseConsentChange(answer: unknown): ConsentChange | null {
  const parsed = change.safeParse(answer);
  return parsed.success ? parsed.data : null;
}
