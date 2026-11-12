// The idp suite's global setup (B09): the local sign-in allow-lists, before any persona signs in, since both
// auth hooks refuse everyone without them (tools/keycloak/auth-gucs.ts; 08 §5.5 fails closed).
import { execFileSync } from 'node:child_process';

export default function setup(): void {
  execFileSync(process.execPath, ['keycloak/auth-gucs.ts'], {
    cwd: import.meta.dirname,
    stdio: 'inherit',
  });
}
