// @cousj/net in the Edge Functions' runtime (08 §15.5; B15 part 3b): Deno loads safeFetch by relative path, as
// it loads @cousj/push, and its rules hold there too. The server is on 127.0.0.1, the only host the
// functions' tests may reach.
import assert from 'node:assert/strict';
import { SafeFetchError, safeFetch } from '../../../packages/net/src/index.ts';

Deno.test(
  'safeFetch reads an allowed origin, and refuses a redirect and another origin, in Deno',
  async () => {
    const server = Deno.serve({ hostname: '127.0.0.1', port: 0, onListen: () => {} }, (request) =>
      new URL(request.url).pathname === '/redirect'
        ? new Response(null, { status: 302, headers: { location: 'https://evil.test/' } })
        : Response.json({ ok: true }),
    );
    const origin = `http://127.0.0.1:${String(server.addr.port)}`;
    try {
      assert.deepEqual((await safeFetch(`${origin}/`, { allow: [origin] })).json(), { ok: true });
      await assert.rejects(
        safeFetch(`${origin}/redirect`, { allow: [origin] }),
        (error: unknown) => error instanceof SafeFetchError && error.reason === 'redirect',
      );
      await assert.rejects(
        safeFetch('https://evil.test/', { allow: [origin] }),
        (error: unknown) => error instanceof SafeFetchError && error.reason === 'host',
      );
    } finally {
      await server.shutdown();
    }
  },
);

// Over the cap, safeFetch cancels the stream it was reading: Deno's sanitizer fails this test on a leaked
// reader or connection (review round 1, F2).
Deno.test('safeFetch cancels a streamed body over the cap, in Deno', async () => {
  const chunk = new Uint8Array(1000).fill(0x61);
  const server = Deno.serve({ hostname: '127.0.0.1', port: 0, onListen: () => {} }, () => {
    let sent = 0;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (sent === 50) {
          controller.close();
          return;
        }
        sent += 1;
        controller.enqueue(chunk);
      },
    });
    return new Response(body, { headers: { 'content-type': 'application/json' } });
  });
  const origin = `http://127.0.0.1:${String(server.addr.port)}`;
  try {
    await assert.rejects(
      safeFetch(`${origin}/`, { allow: [origin], maxBytes: 10_000 }),
      (error: unknown) => error instanceof SafeFetchError && error.reason === 'too_large',
    );
  } finally {
    await server.shutdown();
  }
});
