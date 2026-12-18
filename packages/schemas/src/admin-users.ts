// admin_search_users answer (B41; 06 §9.5): the member search of the console's Users page. The console draws what is parsed here, so a malformed answer is null (a fault, never a half-drawn page).
// The keys are the server's own (snake_case); zod drops every key not named here, so a member role, a place or an id
// the page has no use for never reaches it.
// Account state and staff roles stay text, so the page labels a value this build does not know generically.
import { z } from 'zod';

/** The Beirut month as the server writes it: "2026-09". */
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
