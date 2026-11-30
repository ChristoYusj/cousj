// The sign-in callback URL (08 §5.4 steps 4 and 6; 05 §6.1 step 5, M03): the app reads only `code` or `error`
// from it. A URL that carries a token (the implicit style) is refused with the generic error; a refused
// account comes back as `access_denied` with `not_eligible` (B09's hooks); the code is never part of anything
// but the one answer that hands it to the exchange.
import { describe, expect, it } from 'vitest';
import { parseAuthCallback } from './auth-callback.ts';

const BASE = 'cousj-dev://auth/callback';
// GoTrue's PKCE code is a UUID; this one is made up.
const CODE = '6f1c2d3e-4a5b-4c6d-8e7f-0a1b2c3d4e5f';

describe('parseAuthCallback', () => {
  it('reads the code of a PKCE callback, and nothing else of the URL', () => {
    expect(parseAuthCallback(`${BASE}?code=${CODE}`)).toStrictEqual({ kind: 'code', code: CODE });
    expect(parseAuthCallback(`${BASE}?state=abc&code=${CODE}&flow=pkce`)).toStrictEqual({
      kind: 'code',
      code: CODE,
    });
    expect(parseAuthCallback(`${BASE}?code=${CODE}#`)).toStrictEqual({ kind: 'code', code: CODE });
  });

  it('answers refused for access_denied or not_eligible, whatever else the URL says', () => {
    const refused = { kind: 'refused' };
    // What B09's hooks send back for an ineligible account (evidence/steps/b09/record.md).
    expect(
      parseAuthCallback(`${BASE}?error=access_denied&error_description=not_eligible`),
    ).toStrictEqual(refused);
    // GoTrue repeats an error in the fragment.
    expect(
      parseAuthCallback(
        `${BASE}?error=access_denied&error_code=hook_rejected&error_description=not_eligible` +
          '#error=access_denied&error_code=hook_rejected&error_description=not_eligible',
      ),
    ).toStrictEqual(refused);
    expect(parseAuthCallback(`${BASE}?error=access_denied`)).toStrictEqual(refused);
    expect(
      parseAuthCallback(`${BASE}?error=server_error&error_description=not_eligible`),
    ).toStrictEqual(refused);
    expect(parseAuthCallback(`${BASE}#error=access_denied`)).toStrictEqual(refused);
    // An error wins over a code: nothing is exchanged.
    expect(parseAuthCallback(`${BASE}?code=${CODE}&error=access_denied`)).toStrictEqual(refused);
  });

  it('answers error for any other error, without its words', () => {
    const error = { kind: 'error' };
    expect(
      parseAuthCallback(
        `${BASE}?error=server_error&error_description=Unable+to+exchange+external+code`,
      ),
    ).toStrictEqual(error);
    expect(parseAuthCallback(`${BASE}?error=`)).toStrictEqual(error);
    expect(parseAuthCallback(`${BASE}#error=temporarily_unavailable`)).toStrictEqual(error);
    expect(parseAuthCallback(`${BASE}?code=${CODE}&error=invalid_request`)).toStrictEqual(error);
  });

  it('refuses a URL that carries a token, in the query or in the fragment, even beside a code', () => {
    const error = { kind: 'error' };
    for (const url of [
      `${BASE}#access_token=fictitious-access&refresh_token=fictitious-refresh&token_type=bearer`,
      `${BASE}?access_token=fictitious-access`,
      `${BASE}?code=${CODE}&refresh_token=fictitious-refresh`,
      `${BASE}?code=${CODE}#id_token=fictitious-id`,
      `${BASE}?id_token=fictitious-id&code=${CODE}`,
      `${BASE}?code=${CODE}#access_token=`,
      `${BASE}?code=${CODE}&access%5Ftoken=fictitious-access`,
      `${BASE}?code=${CODE}#provider_token=fictitious-provider`,
      `${BASE}?code=${CODE}&provider_refresh_token=fictitious-provider-refresh`,
      // A refused account's error does not make a token acceptable.
      `${BASE}?error=access_denied#access_token=fictitious-access`,
    ]) {
      expect(parseAuthCallback(url)).toStrictEqual(error);
    }
  });

  it('answers invalid when the code is missing or malformed', () => {
    const invalid = { kind: 'invalid' };
    for (const url of [
      BASE,
      `${BASE}?`,
      `${BASE}?state=abc`,
      `${BASE}?code`,
      `${BASE}?code=`,
      `${BASE}?code=${CODE}&code=${CODE}`,
      `${BASE}?code=${CODE}%20`,
      `${BASE}?code=${CODE}+`,
      `${BASE}?code=${CODE}%00`,
      `${BASE}?code=${CODE}%2F..`,
      `${BASE}?code=%E0%A4%A`,
      `${BASE}?code=${'a'.repeat(513)}`,
      // A code is read from the query only.
      `${BASE}#code=${CODE}`,
      '',
      'not a url',
    ]) {
      expect(parseAuthCallback(url)).toStrictEqual(invalid);
    }
  });

  it('answers invalid for a URL with a character outside printable ASCII, which could hide a name', () => {
    // A URL parser strips a raw TAB, LF or CR, so `access<TAB>_token` is `access_token` to it (review round 1).
    for (const url of [
      `${BASE}?code=${CODE}&access\t_token=fictitious-access#refresh\n_token=fictitious-refresh`,
      `${BASE}?code=${CODE}&access\t_token=fictitious-access`,
      `${BASE}?code=${CODE}#refresh\n_token=fictitious-refresh`,
      `${BASE}?code=${CODE}&err\tor=access_denied`,
      `${BASE}?code=${CODE}&access\r_token=fictitious-access`,
      `${BASE}?code=${CODE}&id\n_token=fictitious-id`,
      `${BASE}?code=${CODE}&state=a\0b`,
      `${BASE}?code=${CODE}&state=café`,
      ` ${BASE}?code=${CODE}`,
      `${BASE}?code=${CODE} `,
    ]) {
      const answer = parseAuthCallback(url);
      expect(answer.kind).not.toBe('code');
      expect(answer).toStrictEqual({ kind: 'invalid' });
    }
  });

  it('answers invalid for a pair whose name is empty or is not a plain name (issue #120)', () => {
    // A querystringify-style reader (the `url-parse` regex `/([^=?#&]+)=?([^&]*)/g`) skips a leading `=`, so it
    // reads `&=access_token=T` as a token and `&=code=Y` as a second code; WHATWG URL reads an empty name.
    for (const url of [
      `${BASE}?code=${CODE}&=access_token=fictitious-access`,
      `${BASE}?code=${CODE}#=access_token=fictitious-access`,
      `${BASE}?code=${CODE}&=code=${CODE}`,
      `${BASE}?code=${CODE}&==code=${CODE}`,
      `${BASE}?code=${CODE}&=`,
      `${BASE}?code=${CODE}#=`,
      `${BASE}?=code=${CODE}`,
      // A name that decodes to one starting with `=`, or with any character outside [A-Za-z0-9_.-].
      `${BASE}?code=${CODE}&%3Daccess_token=fictitious-access`,
      `${BASE}?code=${CODE}&%3D=fictitious-access`,
      `${BASE}?code=${CODE}&access+token=fictitious-access`,
      `${BASE}?code=${CODE}&access%20token=fictitious-access`,
      `${BASE}?code=${CODE}&access_token%3D=fictitious-access`,
      `${BASE}?code=${CODE}&st[ate]=abc`,
      `${BASE}?code=${CODE}&%3Fcode=${CODE}`,
      `${BASE}?code=${CODE}#%23access_token=fictitious-access`,
      `${BASE}?code=${CODE}&%E0%A4%A=abc`,
    ]) {
      const answer = parseAuthCallback(url);
      expect(answer.kind).not.toBe('code');
      expect(answer).toStrictEqual({ kind: 'invalid' });
    }
    // Plain names of every allowed kind still pass beside the code.
    expect(parseAuthCallback(`${BASE}?a.b-c_D9=x&code=${CODE}#x.y=z`)).toStrictEqual({
      kind: 'code',
      code: CODE,
    });
  });

  it('drops one leading "?" of a fragment, as the deep-link parser does (review of #120)', () => {
    // apps/mobile/src/lib/links.ts reads these three the same way; its tests hold the same rows.
    expect(parseAuthCallback(`${BASE}?code=${CODE}#?state=x`)).toStrictEqual({
      kind: 'code',
      code: CODE,
    });
    expect(parseAuthCallback(`${BASE}?code=${CODE}#?`)).toStrictEqual({ kind: 'code', code: CODE });
    expect(parseAuthCallback(`${BASE}?code=${CODE}#?access_token=fictitious-access`)).toStrictEqual(
      { kind: 'error' },
    );
  });

  it('keeps a leading "?" of the query, as WHATWG URL reads it, so no code is seen that it does not see', () => {
    // `url.searchParams` (supabase-js, expo-linking) reads `??code=…` as the name `?code`: no code.
    expect(parseAuthCallback(`${BASE}??code=${CODE}`)).toStrictEqual({ kind: 'invalid' });
  });

  it('answers error for a token before invalid for an odd name, and skips an empty pair', () => {
    expect(
      parseAuthCallback(`${BASE}?code=${CODE}&=&access_token=fictitious-access`),
    ).toStrictEqual({ kind: 'error' });
    expect(parseAuthCallback(`${BASE}?code=${CODE}&&state=x`)).toStrictEqual({
      kind: 'code',
      code: CODE,
    });
  });

  it('never throws, and never puts the code in an answer that is not the code itself', () => {
    for (const url of [
      `${BASE}?code=${CODE}&error=access_denied`,
      `${BASE}?code=${CODE}&error=server_error&error_description=${CODE}`,
      `${BASE}?code=${CODE}#access_token=fictitious-access`,
      `${BASE}?code=${CODE}&code=${CODE}`,
      `${BASE}?code=${CODE}%00`,
      `${BASE}?%E0%A4%A=${CODE}`,
    ]) {
      const answer = parseAuthCallback(url);
      expect(answer.kind).not.toBe('code');
      expect(Object.keys(answer)).toEqual(['kind']);
      expect(JSON.stringify(answer)).not.toContain(CODE);
    }
    // Not a string at all: a deep link can hand the screen anything.
    for (const value of [undefined, null, 7, {}, [`${BASE}?code=${CODE}`]]) {
      expect(parseAuthCallback(value)).toStrictEqual({ kind: 'invalid' });
    }
  });
});
