// A typed read that failed, as TanStack Query's error (design 06 §8.4): the page reads `code` (the server's
// error code or the transport's) and shows the console's sentence for it; nothing the server sent is kept.
import type { RpcResult } from '@cousj/api-client';

export class ReadFailure extends Error {
  readonly code: string;
  constructor(code: string) {
    super(code);
    this.name = 'ReadFailure';
    this.code = code;
  }
}

/** The answer's value, or a ReadFailure with its error code. */
export function unwrap<T>(result: RpcResult<T>): T {
  if (result.error !== null) throw new ReadFailure(result.error.code);
  return result.data;
}
