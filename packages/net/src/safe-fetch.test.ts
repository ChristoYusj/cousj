// safeFetch (design 08 §15.5; B15 part 3b): the one way an Edge Function calls out. Most cases go through an
// injected fetch; redirects, the size cap and the timeout also run against a real server on 127.0.0.1, so
// the web fetch's own behaviour is what is tested. Fictitious hosts and tokens only.
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { DEFAULT_MAX_BYTES, DEFAULT_TIMEOUT_MS, SafeFetchError, safeFetch } from './index.ts';

const MAPBOX = 'https://api.mapbox.test';
const OSRM = 'http://osrm:5000';
const TOKEN = 'b15-fictitious-token';

/** A fetch that answers every request with `response` and records what it was given. */
function fake(response: () => Response) {
  const calls: { url: string; init: RequestInit | undefined }[] = [];
  const fetch: typeof globalThis.fetch = (input, init) => {
    calls.push({ url: input instanceof Request ? input.url : String(input), init });
    return Promise.resolve(response());
  };
  return { calls, fetch };
}

const json = (body: unknown, init: ResponseInit = {}): Response =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'content-type': 'application/json; charset=utf-8' },
    ...init,
  });

async function refusal(promise: Promise<unknown>): Promise<SafeFetchError> {
  const error: unknown = await promise.then(
    () => undefined,
    (thrown: unknown) => thrown,
  );
  expect(error).toBeInstanceOf(SafeFetchError);
  return error as SafeFetchError;
}

describe('safeFetch: where it may call (08 §15.5)', () => {
  it('calls an allowed HTTPS origin and returns the status and the parsed JSON', async () => {
    const { calls, fetch } = fake(() => json({ routes: [{ duration: 600 }] }));
    const response = await safeFetch(`${MAPBOX}/directions/v5/x?access_token=${TOKEN}`, {
      allow: [MAPBOX],
      fetch,
    });
    expect(response.status).toBe(200);
    expect(response.json()).toEqual({ routes: [{ duration: 600 }] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.init?.redirect).toBe('manual');
  });

  it('refuses an origin that is not on the allowlist, before any call', async () => {
    const { calls, fetch } = fake(() => json({}));
    for (const url of [
      'https://evil.test/x',
      'https://api.mapbox.test.evil.test/x',
      'https://api.mapbox.test:8443/x',
      'http://api.mapbox.test/x',
    ]) {
      const error = await refusal(safeFetch(url, { allow: [MAPBOX], fetch }));
      expect(error.reason, url).toBe('host');
    }
    expect(calls).toHaveLength(0);
  });

  it('refuses a scheme other than HTTPS, and plain HTTP to a public host even when listed', async () => {
    const { calls, fetch } = fake(() => json({}));
    expect(
      (await refusal(safeFetch('ftp://api.mapbox.test/x', { allow: [MAPBOX], fetch }))).reason,
    ).toBe('scheme');
    expect(
      (await refusal(safeFetch('file:///etc/passwd', { allow: [MAPBOX], fetch }))).reason,
    ).toBe('scheme');
    expect((await refusal(safeFetch('not a url', { allow: [MAPBOX], fetch }))).reason).toBe('url');
    // a public host in plain HTTP is a broken allowlist: the call is refused whatever the URL
    expect(
      (
        await refusal(
          safeFetch('http://api.mapbox.com/x', { allow: ['http://api.mapbox.com'], fetch }),
        )
      ).reason,
    ).toBe('allowlist');
    expect(calls).toHaveLength(0);
  });

  it('takes plain HTTP only for an internal origin the function lists (OSRM on the Docker network)', async () => {
    const { calls, fetch } = fake(() => json({ code: 'Ok' }));
    for (const origin of [
      OSRM,
      'http://127.0.0.1:5000',
      'http://localhost:5000',
      'http://[::1]:5000',
    ]) {
      const response = await safeFetch(`${origin}/route/v1/driving/35.5,33.9;35.6,33.8`, {
        allow: [origin],
        fetch,
      });
      expect(response.status, origin).toBe(200);
    }
    for (const origin of ['http://host.docker.internal:5000', 'http://osrm.test']) {
      expect((await safeFetch(`${origin}/x`, { allow: [origin], fetch })).status, origin).toBe(200);
    }
    expect(calls).toHaveLength(6);
  });

  it('refuses an allowlist entry that is not a bare origin', async () => {
    const { calls, fetch } = fake(() => json({}));
    for (const entry of [
      'https://api.mapbox.test/directions',
      'https://user@api.mapbox.test',
      'api.mapbox.test',
      'https://api.mapbox.test?x=1',
      '',
    ]) {
      const error = await refusal(safeFetch(`${MAPBOX}/x`, { allow: [entry], fetch }));
      expect(error.reason, entry).toBe('allowlist');
    }
    expect((await refusal(safeFetch(`${MAPBOX}/x`, { allow: [], fetch }))).reason).toBe('host');
    expect(calls).toHaveLength(0);
  });

  it('refuses credentials in the URL', async () => {
    const { calls, fetch } = fake(() => json({}));
    const error = await refusal(
      safeFetch('https://me:secret@api.mapbox.test/x', { allow: [MAPBOX], fetch }),
    );
    expect(error.reason).toBe('credentials');
    expect(calls).toHaveLength(0);
  });

  it('names only the reason and the host in its error, never the path or the query (a token can be there)', async () => {
    const { fetch } = fake(() => json({}));
    const error = await refusal(
      safeFetch(`https://evil.test/a/b?access_token=${TOKEN}`, { allow: [MAPBOX], fetch }),
    );
    expect(error.message).toBe('safeFetch refused the call (host): evil.test');
    expect(error.host).toBe('evil.test');
    expect(`${error.message} ${error.stack ?? ''}`).not.toContain(TOKEN);
    expect(error.message).not.toContain('/a/b');
  });
});

describe('safeFetch: what it accepts back (08 §15.5)', () => {
  it('passes the method, the headers and the body, and keeps a non-2xx status for the caller', async () => {
    const { calls, fetch } = fake(() => json({ error: 'nope' }, { status: 422 }));
    const response = await safeFetch(`${MAPBOX}/x`, {
      allow: [MAPBOX],
      fetch,
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{"a":1}',
    });
    expect(response.status).toBe(422);
    expect(response.json()).toEqual({ error: 'nope' });
    expect(calls[0]?.init?.method).toBe('POST');
    expect(calls[0]?.init?.body).toBe('{"a":1}');
    expect(new Headers(calls[0]?.init?.headers).get('content-type')).toBe('application/json');
  });

  it('refuses a content type other than the expected one', async () => {
    const html = fake(
      () => new Response('<html></html>', { headers: { 'content-type': 'text/html' } }),
    );
    expect(
      (await refusal(safeFetch(`${MAPBOX}/x`, { allow: [MAPBOX], fetch: html.fetch }))).reason,
    ).toBe('content_type');
    const none = fake(() => new Response(new TextEncoder().encode('{}'))); // bytes carry no content type
    expect(
      (await refusal(safeFetch(`${MAPBOX}/x`, { allow: [MAPBOX], fetch: none.fetch }))).reason,
    ).toBe('content_type');
    const text = fake(
      () => new Response('ok', { headers: { 'content-type': 'Text/Plain; charset=utf-8' } }),
    );
    const response = await safeFetch(`${MAPBOX}/x`, {
      allow: [MAPBOX],
      fetch: text.fetch,
      accept: 'text/plain',
    });
    expect(response.text()).toBe('ok');
  });

  it('refuses a body that is not JSON when JSON is read', async () => {
    const { fetch } = fake(
      () => new Response('{not json', { headers: { 'content-type': 'application/json' } }),
    );
    const response = await safeFetch(`${MAPBOX}/x`, { allow: [MAPBOX], fetch });
    expect(() => response.json()).toThrow(SafeFetchError);
    try {
      response.json();
    } catch (error) {
      expect((error as SafeFetchError).reason).toBe('json');
    }
  });

  it('refuses a body over the size cap, by its declared length or as it streams', async () => {
    const declared = fake(() =>
      json({}, { headers: { 'content-type': 'application/json', 'content-length': '2000' } }),
    );
    expect(
      (
        await refusal(
          safeFetch(`${MAPBOX}/x`, { allow: [MAPBOX], fetch: declared.fetch, maxBytes: 1000 }),
        )
      ).reason,
    ).toBe('too_large');
    const streamed = fake(() => json({ pad: 'x'.repeat(5000) }));
    expect(
      (
        await refusal(
          safeFetch(`${MAPBOX}/x`, { allow: [MAPBOX], fetch: streamed.fetch, maxBytes: 1000 }),
        )
      ).reason,
    ).toBe('too_large');
    const fits = fake(() => json({ pad: 'x'.repeat(900) }));
    expect(
      (await safeFetch(`${MAPBOX}/x`, { allow: [MAPBOX], fetch: fits.fetch, maxBytes: 1000 }))
        .status,
    ).toBe(200);
  });

  it('reports a failed call as a network refusal, without the URL', async () => {
    const fetch: typeof globalThis.fetch = () =>
      Promise.reject(new TypeError(`fetch failed for ${MAPBOX}/x?access_token=${TOKEN}`));
    const error = await refusal(
      safeFetch(`${MAPBOX}/x?access_token=${TOKEN}`, { allow: [MAPBOX], fetch }),
    );
    expect(error.reason).toBe('network');
    expect(error.message).not.toContain(TOKEN);
  });

  it('keeps the caller abort apart from its own timeout', async () => {
    const hang: typeof globalThis.fetch = (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(init.signal?.reason as Error);
        });
      });
    const controller = new AbortController();
    const pending = safeFetch(`${MAPBOX}/x`, {
      allow: [MAPBOX],
      fetch: hang,
      signal: controller.signal,
    });
    controller.abort();
    expect((await refusal(pending)).reason).toBe('aborted');
    expect(
      (await refusal(safeFetch(`${MAPBOX}/x`, { allow: [MAPBOX], fetch: hang, timeoutMs: 20 })))
        .reason,
    ).toBe('timeout');
  });

  it('times out at 5 s unless told otherwise (08 §15.5)', async () => {
    expect(DEFAULT_TIMEOUT_MS).toBe(5000);
    vi.useFakeTimers();
    try {
      let seen: AbortSignal | null | undefined;
      const hang: typeof globalThis.fetch = (_input, init) => {
        seen = init?.signal;
        return new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(init.signal?.reason as Error);
          });
        });
      };
      const pending = refusal(safeFetch(`${MAPBOX}/x`, { allow: [MAPBOX], fetch: hang }));
      await vi.advanceTimersByTimeAsync(4999);
      expect(seen?.aborted).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      expect(seen?.aborted).toBe(true);
      expect((await pending).reason).toBe('timeout');
    } finally {
      vi.useRealTimers();
    }
  });

  it('caps a body at 1 MiB unless told otherwise, to the byte, as it streams (08 §15.5)', async () => {
    expect(DEFAULT_MAX_BYTES).toBe(1_048_576);
    /** A JSON-typed answer of `size` bytes in 64 KiB chunks, with no declared length. */
    const streamOf = (size: number): Response => {
      let left = size;
      const body = new ReadableStream<Uint8Array>({
        pull(controller) {
          if (left === 0) {
            controller.close();
            return;
          }
          const n = Math.min(left, 65_536);
          left -= n;
          controller.enqueue(new Uint8Array(n).fill(0x61));
        },
      });
      return new Response(body, { status: 200, headers: { 'content-type': 'application/json' } });
    };
    const exact = await safeFetch(`${MAPBOX}/x`, {
      allow: [MAPBOX],
      fetch: fake(() => streamOf(DEFAULT_MAX_BYTES)).fetch,
    });
    expect(exact.body.byteLength).toBe(DEFAULT_MAX_BYTES);
    const over = refusal(
      safeFetch(`${MAPBOX}/x`, {
        allow: [MAPBOX],
        fetch: fake(() => streamOf(DEFAULT_MAX_BYTES + 1)).fetch,
      }),
    );
    expect((await over).reason).toBe('too_large');
  });

  it('refuses a limit that is not a positive whole number, before any call (our own mistake)', async () => {
    const { calls, fetch } = fake(() => json({}));
    for (const limits of [
      { maxBytes: Number.NaN },
      { maxBytes: Number.POSITIVE_INFINITY },
      { maxBytes: 0 },
      { maxBytes: -1 },
      { maxBytes: 10.5 },
      { timeoutMs: Number.NaN },
      { timeoutMs: 0 },
      { timeoutMs: -5 },
      { timeoutMs: Number.POSITIVE_INFINITY },
      // A timer longer than 2^31 - 1 ms fires after about 1 ms in Node and Deno (review round 2, N1).
      { timeoutMs: 2 ** 31 },
      { timeoutMs: Number.MAX_SAFE_INTEGER },
    ]) {
      const error = await refusal(safeFetch(`${MAPBOX}/x`, { allow: [MAPBOX], fetch, ...limits }));
      expect(error.reason, JSON.stringify(limits)).toBe('options');
    }
    expect(calls).toHaveLength(0);
  });

  it('accepts the longest timer the runtime keeps, 2^31 - 1 ms', async () => {
    const { fetch } = fake(() => json({ ok: true }));
    const result = await safeFetch(`${MAPBOX}/x`, {
      allow: [MAPBOX],
      fetch,
      timeoutMs: 2 ** 31 - 1,
    });
    expect(result.status).toBe(200);
  });

  it('refuses a signal that is not an AbortSignal as options, and starts no timer (review round 2, N2)', async () => {
    vi.useFakeTimers();
    try {
      const { calls, fetch } = fake(() => json({}));
      const signal = { aborted: false, addEventListener() {}, removeEventListener() {} };
      const error = await refusal(
        safeFetch(`${MAPBOX}/x`, {
          allow: [MAPBOX],
          fetch,
          signal: signal as unknown as AbortSignal,
        }),
      );
      expect(error.reason).toBe('options');
      expect(calls).toHaveLength(0);
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('refuses an opaque redirect (a browser-like runtime) as a redirect', async () => {
    let cancelled = false;
    const opaque = {
      type: 'opaqueredirect',
      status: 0,
      headers: new Headers(),
      body: new ReadableStream({
        cancel() {
          cancelled = true;
        },
      }),
    } as unknown as Response;
    const error = await refusal(
      safeFetch(`${MAPBOX}/x`, { allow: [MAPBOX], fetch: () => Promise.resolve(opaque) }),
    );
    expect(error.reason).toBe('redirect');
    expect(cancelled).toBe(true);
  });
});

describe('safeFetch against a real server on 127.0.0.1', () => {
  let server: Server;
  let origin = '';
  beforeAll(async () => {
    server = createServer((request, response) => {
      if (request.url === '/redirect') {
        response.writeHead(302, { location: 'https://evil.test/' }).end();
      } else if (request.url === '/big') {
        response.writeHead(200, { 'content-type': 'application/json' });
        response.end(JSON.stringify({ pad: 'x'.repeat(100_000) }));
      } else if (request.url === '/slow') {
        setTimeout(
          () => response.writeHead(200, { 'content-type': 'application/json' }).end('{}'),
          1000,
        );
      } else {
        response.writeHead(200, { 'content-type': 'application/json' }).end('{"ok":true}');
      }
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    origin = `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`;
  });
  afterAll(() => {
    server.closeAllConnections();
    server.close();
  });

  it('reads an answer', async () => {
    expect((await safeFetch(`${origin}/`, { allow: [origin] })).json()).toEqual({ ok: true });
  });

  it('never follows a redirect (ASVS 15.3.2)', async () => {
    expect((await refusal(safeFetch(`${origin}/redirect`, { allow: [origin] }))).reason).toBe(
      'redirect',
    );
  });

  it('stops reading at the size cap', async () => {
    expect(
      (await refusal(safeFetch(`${origin}/big`, { allow: [origin], maxBytes: 10_000 }))).reason,
    ).toBe('too_large');
  });

  it('stops waiting at the timeout', async () => {
    expect(
      (await refusal(safeFetch(`${origin}/slow`, { allow: [origin], timeoutMs: 50 }))).reason,
    ).toBe('timeout');
  });
});
