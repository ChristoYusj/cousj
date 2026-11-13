// The integration suite's global setup (B12): the local sign-in allow-lists (both auth hooks refuse everyone
// without them, 08 §5.5) and the Realtime tenant of 01 §12 (private channels only, the limits), before any
// persona signs in or joins.
import { execFileSync } from 'node:child_process';

export default function setup(): void {
  for (const script of ['keycloak/auth-gucs.ts', 'realtime/tenant.ts']) {
    execFileSync(process.execPath, [script], { cwd: import.meta.dirname, stdio: 'inherit' });
  }
}
