// The words of one inbox row (05 M43: "title/body rendered on the device from notifications.<type>.title|body
// with params"), from its type and its ctx (02 §6.6.1: ids, names and times, never a coordinate or a message
// body). The copy draft gives a sentence to four types only (docs/design/copy/en.draft.json, the S10-Inbox
// board): request.created, reminder.t60, trip.edited and invite.accepted. Every other type, and a row whose
// ctx lacks a value its title needs, is 05 M43's generic row "Trip update"; a second line whose values are
// missing is left out. The ctx names read here are a contract with the steps that emit notifications, which
// must write them (decisions log, Sat 28 Nov 2026): `member_name` and `driver_name` (full names), `campus_id`
// (03 §3.20's own name) and `direction`, and the instants `departure_at`, `pickup_at`, `old_departure_at` and
// `new_departure_at`; the campus is shown by its code from the campuses table, as the board draws it.
import type { AppIconName } from '@cousj/design-tokens/icons';
import type { TFunction } from 'i18next';
import { formatDate, formatTime, formatWeekday, pickupRange } from '../../lib/time';

/** A notification's ctx: flat string, number and boolean values (02 `private.params_ok`). */
export type NotificationCtx = Readonly<Record<string, string | number | boolean>>;

export interface InboxText {
  icon: AppIconName;
  goodNews: boolean;
  title: string;
  description?: string;
  descriptionSpoken?: string;
}

function text(ctx: NotificationCtx, name: string): string | undefined {
  const value = ctx[name];
  return typeof value === 'string' && value.trim() !== '' ? value : undefined;
}

function instant(ctx: NotificationCtx, name: string): Date | undefined {
  const value = text(ctx, name);
  if (value === undefined) return undefined;
  const at = new Date(value);
  return Number.isNaN(at.getTime()) ? undefined : at;
}

/** The trip's campus code and direction, when the ctx names a campus of the list. */
function campusOf(ctx: NotificationCtx, codes: ReadonlyMap<string, string>) {
  const id = text(ctx, 'campus_id');
  const code = id === undefined ? undefined : codes.get(id);
  const direction = ctx['direction'];
  if (code === undefined || (direction !== 'to_campus' && direction !== 'from_campus')) {
    return undefined;
  }
  return { code, toCampus: direction === 'to_campus' };
}

/** "Mon 12 Oct · to CST" (trip.line.short.*), or nothing when a value is missing. */
function tripLine(t: TFunction, ctx: NotificationCtx, codes: ReadonlyMap<string, string>) {
  const campus = campusOf(ctx, codes);
  const departure = instant(ctx, 'departure_at');
  if (campus === undefined || departure === undefined) return undefined;
  const params = { date: formatDate(departure), campusCode: campus.code };
  return campus.toCampus ? t('trip.line.short.to', params) : t('trip.line.short.from', params);
}

function reminder(
  t: TFunction,
  ctx: NotificationCtx,
  codes: ReadonlyMap<string, string>,
  driver: string,
): Pick<InboxText, 'description' | 'descriptionSpoken'> {
  const campus = campusOf(ctx, codes);
  if (campus === undefined) return {};
  if (campus.toCampus) {
    const pickup = instant(ctx, 'pickup_at');
    if (pickup === undefined) return {};
    const range = pickupRange(pickup);
    // The catalogue writes the range as formatTimeRange does: a thin space and a word joiner on each side
    // of the en dash (07 §8.4).
    const params = { from: formatTime(range.from), to: formatTime(range.to), driver };
    return {
      description: t('notifications.reminder.t60.body.to', params),
      descriptionSpoken: t('notifications.reminder.t60.body.to.a11y', params),
    };
  }
  const departure = instant(ctx, 'departure_at');
  if (departure === undefined) return {};
  return {
    description: t('notifications.reminder.t60.body.from', {
      campusCode: campus.code,
      time: formatTime(departure),
      driver,
    }),
  };
}

const GENERIC = { icon: 'inbox', goodNews: false } as const;

/** The row's icon and words; never throws. */
export function inboxText(
  t: TFunction,
  type: string,
  ctx: NotificationCtx,
  codes: ReadonlyMap<string, string>,
): InboxText {
  const generic: InboxText = { ...GENERIC, title: t('notifications.unknown.title') };
  const member = text(ctx, 'member_name');
  const driver = text(ctx, 'driver_name');
  switch (type) {
    case 'request.created':
      if (member === undefined) return generic;
      return {
        icon: 'pin.other',
        goodNews: false,
        title: t('notifications.request.created.title', { name: member }),
        description: tripLine(t, ctx, codes),
      };
    case 'invite.accepted':
      if (member === undefined) return generic;
      return {
        icon: 'status.ok',
        goodNews: true,
        title: t('notifications.invite.accepted.title', { name: member }),
        description: tripLine(t, ctx, codes),
      };
    case 'reminder.t60':
      if (driver === undefined) return generic;
      return {
        icon: 'time',
        goodNews: false,
        title: t('notifications.reminder.t60.title'),
        ...reminder(t, ctx, codes, driver),
      };
    case 'trip.edited': {
      const departure = instant(ctx, 'departure_at');
      if (driver === undefined || departure === undefined) return generic;
      const before = instant(ctx, 'old_departure_at');
      const after = instant(ctx, 'new_departure_at');
      return {
        icon: 'edit',
        goodNews: false,
        title: t('notifications.trip.edited.title', {
          driver,
          day: formatWeekday(departure, 'long'),
        }),
        description:
          before === undefined || after === undefined
            ? undefined
            : t('notifications.trip.edited.departure', {
                old: formatTime(before),
                new: formatTime(after),
              }),
      };
    }
    default:
      return generic;
  }
}
