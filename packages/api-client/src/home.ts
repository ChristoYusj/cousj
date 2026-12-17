// B30, Home's read (05 M11 Reads; S0-86, S0-87): getHome calls get_home() and parses its answer with
// @cousj/schemas, settled as the first run's reads are (first-run-reads.ts).
import { parseHome, type Home } from '@cousj/schemas';
import { settle, type Pending, type RpcResult } from './first-run-reads.ts';

/** The part of a client getHome uses. */
export interface HomeClient {
  rpc(name: 'get_home'): { abortSignal(signal: AbortSignal): Pending };
}

/** The caller's first name, next occurrence within 7 days and what waits for them. */
export async function getHome(client: HomeClient, signal: AbortSignal): Promise<RpcResult<Home>> {
  return settle(await client.rpc('get_home').abortSignal(signal), signal, parseHome);
}
