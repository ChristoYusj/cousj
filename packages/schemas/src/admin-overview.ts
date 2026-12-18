// admin_overview() answer (B46; 06 §9.2, §8.1): the counts behind the console's Overview ("Needs you" list and
// "Campuses this week") and the sidebar badges. Counts and campus labels only; the console shows what is parsed
// here, so a malformed answer is null (a fault, never a half-drawn page). The types are the answer's own keys
// (snake_case), as the server names them; zod drops every key not named here.
import { z } from 'zod';

const count = z.number().int().min(0);

const overview = z.object({
  campus_id: z.uuid().nullable(),
  reports: z.object({
    open_unassigned: count,
    assigned_to_me: count,
    escalated: count,
    queue_total: count,
    oldest_open_at: z.iso.datetime({ offset: true }).nullable(),
    overdue: count,
  }),
  contests: z.object({ open: count, overdue: count }),
  campuses: z.array(
    z.object({
      campus_id: z.uuid(),
      code: z.string(),
      short_name: z.string(),
      trips_next_7d: count,
      booked_seats: count,
      open_pins: count,
    }),
  ),
});

export type AdminOverview = z.infer<typeof overview>;
export type OverviewCampus = AdminOverview['campuses'][number];

export function parseAdminOverview(answer: unknown): AdminOverview | null {
  const parsed = overview.safeParse(answer);
  return parsed.success ? parsed.data : null;
}
