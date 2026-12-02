// get_legal_document(kind)'s answer (B24; 02 §6.1.8; 05 M06, M66): the current published text of one kind, to
// a signed-in member. The answer is parsed before use: a malformed one is null.
import { describe, expect, it } from 'vitest';
import { LEGAL_DOCUMENT_KINDS, parseLegalDocument } from './legal-document.ts';

// The shape the migration builds (20261128100000_b24b_account_state.sql), with a fictitious text.
const answer = {
  kind: 'charter',
  version: '1.0',
  title: 'Community charter',
  body_md: '## Be on time\n\nWait five minutes at the pickup point.',
  published_at: '2026-11-20T08:00:00+00:00',
};

describe('LEGAL_DOCUMENT_KINDS', () => {
  it('lists the five kinds get_legal_document accepts, in the enum order', () => {
    expect(LEGAL_DOCUMENT_KINDS).toEqual([
      'charter',
      'privacy_notice',
      'live_location_notice',
      'wallet_terms',
      'licences',
    ]);
  });
});

describe('parseLegalDocument', () => {
  it('reads the kind, version, title, Markdown body and publication time', () => {
    expect(parseLegalDocument(answer)).toEqual({
      kind: 'charter',
      version: '1.0',
      title: 'Community charter',
      bodyMd: '## Be on time\n\nWait five minutes at the pickup point.',
      publishedAt: '2026-11-20T08:00:00+00:00',
    });
    for (const kind of LEGAL_DOCUMENT_KINDS) {
      expect(parseLegalDocument({ ...answer, kind })?.kind).toBe(kind);
    }
  });

  it('refuses an unknown kind, an empty version or title, a missing body or a text not yet published', () => {
    expect(parseLegalDocument({ ...answer, kind: 'cookies' })).toBeNull();
    expect(parseLegalDocument({ ...answer, version: '' })).toBeNull();
    expect(parseLegalDocument({ ...answer, title: '' })).toBeNull();
    const partial: Record<string, unknown> = { ...answer };
    delete partial['body_md'];
    expect(parseLegalDocument(partial)).toBeNull();
    expect(parseLegalDocument({ ...answer, body_md: '' })).toBeNull();
    // The server returns only a published text: a null or malformed publication time is a fault.
    expect(parseLegalDocument({ ...answer, published_at: null })).toBeNull();
    expect(parseLegalDocument({ ...answer, published_at: 'soon' })).toBeNull();
  });

  it('refuses what is not an object', () => {
    for (const value of [null, undefined, [], 'charter', 1]) {
      expect(parseLegalDocument(value)).toBeNull();
    }
  });
});
