// The active campuses (02 §6.2.1; 05 M16, M22): the `campuses` rows the campus picker reads, by `sort`. A row
// keeps the picker's seven fields; the location and the geofence are dropped. A list with one malformed row is
// null as a whole.
import { z } from 'zod';

/** One active campus, as the picker shows it. */
export interface Campus {
  id: string;
  code: string;
  name: string;
  short_name: string;
  aliases: string[];
  address: string;
  sort: number;
}

const row = z.object({
  id: z.uuid(),
  // campuses_code_chk.
  code: z.string().regex(/^[A-Z]{2,6}(-[A-Z]{2,4})?$/),
  name: z.string().min(1),
  short_name: z.string().min(1),
  aliases: z.array(z.string()),
  address: z.string().min(1),
  sort: z.number().int(),
});

export function parseCampuses(answer: unknown): Campus[] | null {
  const parsed = z.array(row).safeParse(answer);
  if (!parsed.success) return null;
  return parsed.data.map(({ id, code, name, short_name, aliases, address, sort }) => ({
    id,
    code,
    name,
    short_name,
    aliases,
    address,
    sort,
  }));
}
