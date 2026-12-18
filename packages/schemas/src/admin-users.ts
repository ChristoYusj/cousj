// admin_search_users and admin_get_user answers (B41; 06 §9.5): the member search and the member detail of the
// console's Users pages. The console draws what is parsed here, so a malformed answer is null (a fault, never a
// half-drawn page). The keys are the server's own (snake_case); zod drops every key not named here, so a member role, a
// place or an id the page has no use for never reaches it. The e-mail is the admin read's only: a moderator's answer
// has no such key.
// Account state and staff roles stay text, so the page labels a value this build does not know generically.
import { z } from 'zod';

const count = z.number().int().nonnegative();
/** A Beirut date as the server writes it: "2026-12-17" (day) or "2026-09" (month). */
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const month = z.string().regex(/^\d{4}-\d{2}$/);

const hit = z.object({
  user_id: z.uuid(),
  display_name: z.string(),
  account_status: z.string(),
  staff_roles: z.array(z.string()),
  member_since: month,
});

const search = z.object({ rows: z.array(hit), more_results: z.boolean() });
export type UserHit = z.infer<typeof hit>;
export type UserSearch = z.infer<typeof search>;

export function parseAdminUserSearch(answer: unknown): UserSearch | null {
  const parsed = search.safeParse(answer);
  return parsed.success ? parsed.data : null;
}

const detail = z.object({
  user_id: z.uuid(),
  display_name: z.string(),
  faculty: z.string().nullable(),
  account_status: z.string(),
  suspended_until: z.iso.datetime({ offset: true }).nullable(),
  // The moderation action that stands against the member now (06 §10): the Decide panel's lift needs it. A missing key
  // reads as none.
  active_action_id: z.uuid().nullable().default(null),
  member_since: day,
  last_sign_in: day.nullable(),
  verified: z.boolean(),
  verified_on: day.nullable(),
  attestations: z.object({
    age_18_plus: day.nullable(),
    driving: day.nullable(),
    charter: z.object({ version: z.string(), on: day }).nullable(),
  }),
  reports: z.object({ received: count, filed: count }),
  reliability: z.object({ window_months: count, no_shows: count, late_cancellations: count }),
  blocks: z.object({ system_cancellations: count }),
  staff_roles: z.array(z.string()),
  email: z.string().nullable().optional(),
});
export type UserDetail = z.infer<typeof detail>;

export function parseAdminUserDetail(answer: unknown): UserDetail | null {
  const parsed = detail.safeParse(answer);
  return parsed.success ? parsed.data : null;
}
