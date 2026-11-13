// The HTTP shell of an internal push function (notify-dispatch, push-receipts; design 01 §4 rows 16 and 18,
// §6; B13b): POST only, the signed wake header checked before anything else, then the work with the svc
// client and the PushProvider built from the environment. The answer and the one log line hold counts
// only, never a token, a text or a response body (CLAUDE.md "never log tokens"). An error is a 03 §1.3 code
// where one applies (`forbidden`, `invalid_input`); a server fault is a bare 500 or 502.
import {
  ExpoPushProvider,
  PushSendError,
  type PushProvider,
} from '../../../packages/push/src/index.ts';
import { verifyInternal } from './internal-auth.ts';
import { SvcError, svcClient, type Svc } from './svc.ts';

export interface Deps {
  svc: Svc;
  provider: PushProvider;
}

/** What a push function reads from its environment (./config.ts reads it; tests pass their own). */
export interface FunctionConfig {
  secret: string | undefined;
  supabaseUrl: string | undefined;
  serverKey: string | undefined;
  pushUrl: string | undefined;
  pushToken: string | undefined;
}

export interface HandlerOptions {
  config: FunctionConfig;
  now?: () => number;
  fetch?: typeof fetch;
  log?: (line: string) => void;
}

const reply = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const present = (value: string | undefined): value is string => value !== undefined && value !== '';

function depsFrom(options: HandlerOptions): Deps | undefined {
  const { supabaseUrl, serverKey, pushUrl, pushToken } = options.config;
  if (!present(supabaseUrl) || !present(serverKey) || !present(pushUrl)) return undefined;
  const fetcher = options.fetch === undefined ? {} : { fetch: options.fetch };
  try {
    return {
      svc: svcClient({ url: supabaseUrl, key: serverKey, ...fetcher }),
      provider: new ExpoPushProvider({ url: pushUrl, accessToken: pushToken, ...fetcher }),
    };
  } catch {
    return undefined;
  }
}

export function internalHandler(
  name: string,
  run: (deps: Deps) => Promise<object>,
  options: HandlerOptions,
): (request: Request) => Promise<Response> {
  const now = options.now ?? Date.now;
  const log = options.log ?? ((line: string) => console.log(line));
  return async (request) => {
    await request.body?.cancel();
    if (request.method !== 'POST') return reply(405, { code: 'invalid_input' });
    const auth = await verifyInternal(
      request.headers.get('x-internal-auth'),
      name,
      options.config.secret,
      now(),
    );
    if (auth === 'no_secret') {
      log(JSON.stringify({ fn: name, error: 'not_configured' }));
      return reply(500, {});
    }
    if (auth !== 'ok') {
      log(JSON.stringify({ fn: name, refused: auth }));
      return reply(403, { code: 'forbidden' });
    }
    const deps = depsFrom(options);
    if (deps === undefined) {
      log(JSON.stringify({ fn: name, error: 'not_configured' }));
      return reply(500, {});
    }
    try {
      const summary = await run(deps);
      log(JSON.stringify({ fn: name, ...summary }));
      return reply(200, summary);
    } catch (error) {
      const code =
        error instanceof SvcError
          ? `svc_${String(error.status)}`
          : error instanceof PushSendError
            ? error.code
            : 'internal';
      log(JSON.stringify({ fn: name, error: code }));
      return reply(502, {});
    }
  };
}
