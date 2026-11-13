// Serves the fake Expo Push server's web handler (packages/push) over Node's http for the end-to-end suite
// (B13b), so the Edge Function in its container reaches it as host.docker.internal. A response body that
// breaks off (the fake's `lost` verdict) destroys the socket, as a lost connection would.
import { createServer, type IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';

export interface Served {
  port: number;
  close: () => Promise<void>;
}

async function toRequest(incoming: IncomingMessage, port: number): Promise<Request> {
  const chunks: Buffer[] = [];
  for await (const chunk of incoming) chunks.push(chunk as Buffer);
  const headers = new Headers();
  for (const [name, value] of Object.entries(incoming.headers)) {
    if (typeof value === 'string') headers.set(name, value);
  }
  const method = incoming.method ?? 'GET';
  return new Request(`http://127.0.0.1:${String(port)}${incoming.url ?? '/'}`, {
    method,
    headers,
    ...(method === 'GET' || method === 'HEAD' ? {} : { body: Buffer.concat(chunks) }),
  });
}

export function serveFake(
  handle: (request: Request) => Promise<Response>,
  host: string,
): Promise<Served> {
  let port = 0;
  const server = createServer((incoming, outgoing) => {
    void (async () => {
      const response = await handle(await toRequest(incoming, port));
      outgoing.writeHead(response.status, Object.fromEntries(response.headers));
      try {
        if (response.body !== null) {
          for await (const chunk of response.body) outgoing.write(chunk);
        }
        outgoing.end();
      } catch {
        outgoing.destroy();
      }
    })();
  });
  return new Promise((resolve) => {
    server.listen(0, host, () => {
      port = (server.address() as AddressInfo).port;
      resolve({
        port,
        close: () =>
          new Promise((done) => {
            server.closeAllConnections();
            server.close(() => {
              done();
            });
          }),
      });
    });
  });
}
