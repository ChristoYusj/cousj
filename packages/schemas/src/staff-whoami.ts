// admin_whoami() and admin_session_start() answers (B19; 06 §4.2 steps 4 and 5, §10). The console routes on
// whoami (no role: /no-access; not active: /no-access; MFA owed: /mfa; else the session starts), so the answer
// is parsed before use and a malformed one is null: the console then treats it as a fault, never as staff.
// The display name is the caller's own; nothing here is logged.
import { z } from 'zod';

export type StaffRole = 'moderator' | 'admin';
export type StaffAccountStatus = 'active' | 'suspended' | 'banned' | 'deleting';

export interface StaffWhoami {
  userId: string;
  displayName: string | null;
  roles: StaffRole[];
  accountStatus: StaffAccountStatus;
  aal: 'aal1' | 'aal2';
  mfa: { required: boolean; enrolled: boolean };
  environment: string | null;
  walletProvider: string | null;
  flags: Record<string, boolean>;
}

export interface SessionStart {
  startedAt: string;
}

const whoami = z.object({
  user_id: z.uuid(),
  display_name: z.string().nullable(),
  roles: z.array(z.enum(['moderator', 'admin'])),
  account_status: z.enum(['active', 'suspended', 'banned', 'deleting']),
  aal: z.enum(['aal1', 'aal2']),
  mfa: z.object({ required: z.boolean(), enrolled: z.boolean() }),
  environment: z.string().nullable(),
  wallet_provider: z.string().nullable(),
  flags: z.record(z.string(), z.boolean()),
});

export function parseStaffWhoami(answer: unknown): StaffWhoami | null {
  const parsed = whoami.safeParse(answer);
  if (!parsed.success) return null;
  const value = parsed.data;
  return {
    userId: value.user_id,
    displayName: value.display_name,
    roles: value.roles,
    accountStatus: value.account_status,
    aal: value.aal,
    mfa: value.mfa,
    environment: value.environment,
    walletProvider: value.wallet_provider,
    flags: value.flags,
  };
}

const sessionStart = z.object({ started_at: z.iso.datetime({ offset: true }) });

export function parseSessionStart(answer: unknown): SessionStart | null {
  const parsed = sessionStart.safeParse(answer);
  return parsed.success ? { startedAt: parsed.data.started_at } : null;
}
