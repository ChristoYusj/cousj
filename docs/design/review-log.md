# Design review log

The record of each extra's design pass (design 09 §10.1, §10.8): a re-check of the extra's F2 boards (07 UI-12,
§12.6 item 4) against the core as built, the DR checks of 07 §12.5 on what the pass changes, the boards it draws,
and the decisions that bind the extra's steps. A decision here amends the design it names; that design carries a
dated pointer line. One section per pass, in the order the passes run.

## X7 · Comforts (B89), Tue 15 Dec 2026

**Signed:** Claude (Opus), Tue 15 Dec 2026, under the student's delegation of the same day (product, design and technical calls are Claude's, each logged, the big ones after the other model's opinion: Sonnet, see "Second opinion" below; the student keeps personal data beyond the design, scope and legal texts). Nothing here adds a kind of personal data the design does not already name: the saved ride's pin is 08 §23 X7's own row, and its label is the same kind as a ride request's pickup label; the group's audience is 08 §23 X7's "accepted passengers + driver". The student can reopen any decision below; until then B90 to B96 build to it.

**Against:** `main` at `eed267b` (B33's bookings merged). The core is still being built (B28 to B38 in progress):
where an X7 step needs a core screen that is not merged yet, it builds on that screen's merged version and the
lane that owns it.

**Boards re-checked** (docs/design/screens): M19 (the instant-booking row), M27, M17 place search (Android, iOS),
M65 (Android), M71 (Android, iOS), M14, M22 and M23 ("Saved rides", "Alert me about new matches"), M42. **Drawn by
this pass** (07 §12.6 item 4, S0-161: they had no artboard): M69 and M70, Android, at F2 (below).

### Decisions

**X7-1 · Instant booking (B90; M19, M27; 03 RQ-2, §4.4, §4.5).**
- Data: `trips.instant_booking` and `trip_series.instant_booking`, boolean, not null, default false (02, as
  designed). `publish_trip` and `edit_trip` take it once `features.instant_booking` is on; while the flag is off,
  `true` keeps today's `invalid_input('instant_booking', 'not_available')`.
- One call, one transaction: the app first gets the insertion quote for the trip and its pickup from the
  route-quote function (B15's), then calls `create_ride_request` with a new optional `p_route_quote_id`. When the
  trip is instant and the quote is the server's own, fresh and made for this caller, trip and pickup, the function
  creates the request and accepts it in the same transaction; otherwise it creates a pending request exactly as
  today. So a crash never leaves a booked-but-unannounced or announced-but-unbooked state, and the driver gets one
  push, never a "new request" for a seat already booked.
- The accept part is B33's accept body moved into one private function with the actor as a parameter (the driver
  for `accept_ride_request`, null for instant booking): the same seat lock (§1.8), guards, promise check and hold
  (B84, with X6), so the race test still gives one seat. With a null actor the driver-only `not_found` does not apply, and a new check stands in for the caller being the driver: the trip's driver is an active member (a suspended driver's trip takes no instant booking). 03 §4.4's inputs gain `p_route_quote_id` with B90. The audit row is `actor_kind = 'system'`, reason
  `instant_booking` (b03c's `private.audit` already writes a null actor as the system).
- Instant only when nothing else moves: the late-risk acknowledgement is the driver's alone, so a quote that needs it
  falls back to a pending request, and so does a quote that changes any other booking's promised pickup (no
  `trip.route_changed` the driver never saw). Every other failed guard falls back to pending too; the passenger
  never sees an error for it.
- Events: on success the passenger gets `request.accepted` and the driver a new `booking.instant_created` (added to
  the push catalogue: `push.trip_update`, high; inbox "Maya Khoury booked a seat" with the trip line); on a fallback,
  `request.created` as today. Idempotent by `p_client_request_id`, as today.
- Copy: M19 row "Instant booking", hint "Passengers book without waiting for you", a switch, off by default
  (S0-102: the hint is the driver's consent; they can still remove a passenger as in the core); M27 button "Book now"
  on an instant trip, "Request a seat" otherwise; M26 then shows the booked state or today's "Request sent".

**X7-2 · Saved rides (B91; M22, M23, M69; 08 §23 X7).**
- Name: "Saved rides" everywhere the member sees it (S0-91); "saved search" stays the code and table name.
- Data (02, new, `public.saved_searches`): `id`, `member_id` (cascade on account deletion), `campus_id`,
  `direction`, `pin` (geography point, the same precision as a ride request's pickup), `point_label` (the locality
  label shown on M69), `weekdays` (smallint bitmask, Mon = 1 … Sun = 64, not 0), `window_start` and `window_end`
  (time, Beirut, `window_end > window_start`: no window across midnight), `created_at`, `last_match_at`. At most 5
  per member (`save_search` refuses the sixth with `limit_reached`). RLS: the owner reads their own rows; no DML
  (RPCs `save_search`, `list_saved_searches`, `delete_saved_search`). An inventory row per column (the pin is
  personal data).
- Matching: when a trip is published or materialised, a job step finds the saved rides it serves with search's own
  visibility rules (03 §4.4: campus and direction, status, seats, the 15-minute cut-off, no block either way, never
  the trip's own driver), the departure's weekday and time in the window, and the pin within the matcher's pickup
  reach (04). One `saved_search.match` per (saved ride, trip), and at most one per saved ride per Beirut day
  (`last_match_at`), so a busy commute route does not flood the member.
- Push: the lock screen stays generic (`push.trip_update`; APP-CONCEPT §2 ranks above S0-91's sample text, which
  names a campus). The inbox row reads "A ride matches your saved ride" with the trip line, and opens
  `/find/results?saved=<id>`.

**X7-3 · Group chat (B92; M71, M14, M42; 02 §6.5; 03 §3.15, §3.17).**
- Beside, not instead: each booking keeps its 1:1 chat (`unique (booking_id)` unchanged); the trip also has one
  group, listed in M14 beside the 1:1 rows.
- Data: `conversations.kind` (`direct` default, or `trip_group`); a `trip_group` row has no `booking_id`, no
  `passenger_id` and null `driver_read_at` and `passenger_read_at` (checks tie them to `kind = 'direct'`), one per
  trip (`unique (trip_id) where kind = 'trip_group'`), and a `topic_key` (uuid) for its Realtime topic; B92's forward migration drops the not-null on `booking_id` and `passenger_id` for that. New
  `public.conversation_members` (`conversation_id`, `member_id`, `joined_at`, `left_at`, `read_at`; primary key on
  the pair; an index on `(member_id, left_at)`) holds a group's roster. `private.rls_conversation_member` splits: the 1:1 case as today (the two columns, the block check per pair), the group case a current row of the roster.
- Who: the driver and every passenger whose booking is `confirmed` or `boarded` (and `completed`, for the read-only
  period). The group opens with the first confirmed booking. One trigger on `bookings` status changes keeps the
  roster, so every path that ends a booking (cancel, removal, no-show, block, auto-close, a dispute's outcome, a
  security cancel, account deletion) sets `left_at` in its own transaction without each path having to remember it.
  A member who books the same trip again re-joins and sees only messages from their newest `joined_at`.
- Revocation: on any roster loss the group's `topic_key` rotates and the remaining members get a `roster_changed`
  broadcast and rejoin the new topic (the live-session pattern of 03 §3.16), so a removed member's open subscription
  goes stale at once; the `realtime.messages` policy reads the same membership function.
- Blocks are per pair, not per conversation: a block between two passengers of the same trip ends no booking (DL-9
  ends shared bookings between a passenger and a driver only), so neither leaves the group. Instead the blocker never
  sees the blocked member's messages, name or initials (the `messages` read and the roster read filter the pair both
  ways), neither gets a push for the other's messages, and the group is never closed by a block (the 1:1 rule of
  closing the whole conversation does not carry over). A block between a passenger and the driver ends that booking,
  so the passenger leaves the group as above.
- Rules otherwise as 1:1: 03 §3.15's content rules, quick replies, read-only after the trip by the same setting `chat.read_only_after_trip` (7 days since S0-126; 02 §6.5.1 and 03 §1.6 still say 24 h, which the chat step corrects), deleted 30 days after, `legal_hold` while a report on it is open. A report's evidence snapshot on a group holds the
  reported message and the messages around it, not the whole group; moderators reach no more of it than that.
- Push: `message.new` to every current member but the sender and anyone either side of a block with them, collapsed
  per (conversation, recipient) at most once per 5 minutes (03 §3.20's dedupe key already fits); the generic text
  without the role line ("New message", S0-160), since "From your driver" would be wrong for a passenger's message.
- Names: the board's names over incoming bubbles are the members' **full names** (the identity rule: only the map
  chips and the stop list shorten a name), with the stacked initials in the top bar.

**X7-4 · Per-type notification settings (B93; M65; 03 §3.20).**
- The M65 board's five switches: Requests and invites, Trip changes and cancellations, Reminders before a trip,
  Messages, Saved rides (and Wallet when X6 is on), then "Safety and account notices always come through." All on
  by default; the board shows Saved rides off as a sample state, but saving a ride is itself the opt-in to its
  alerts, so off by default would make a new saved ride silent.
- A switch maps event types (not generic keys, which some types share), listed in 03 §3.20 with B93: requests =
  `request.created`, `invite.*`, `booking.instant_created`; trip changes = `request.accepted`, `request.declined`,
  `request.expired`, `request.cancelled`, `trip.edited`, `trip.route_changed`, `trip.cancelled`, `trip.started`,
  `booking.cancelled_by_passenger`, `booking.removed_by_driver`, `series_booking.ended`, `driver.at_pickup`,
  `arrival.recorded`, `contest.resolved`, `late_arrival.marked` (to passengers); reminders = `reminder.t60`, `reminder.t15`, `rating.requested`; messages = `message.new`; saved rides =
  `saved_search.match`; wallet = `wallet.*`. Never muted: every `push.action_needed` event (`noshow.marked`,
  `driver_no_show.reported`, `late_arrival.marked` to the driver, `contest.opened`, `trip.holiday_prompt`, the funds prompts), every
  `push.account` event, `trip.security_cancelled`, and staff pushes (06). A new event type joins a switch or the
  never-muted list in the step that adds it (B34's catalogue test is the reminder).
- Data (02, new, `public.notification_preferences`): `member_id` (primary key, cascade), one boolean column per
  switch (a new switch is a forward migration, typed in the DTO and the inventory), `updated_at`; a missing row
  means all on. `private.emit` still writes the inbox row, and skips only the outbox row when the recipient's switch
  is off (after its push-token check; the dedupe key unchanged). RPCs `get_notification_preferences`,
  `set_notification_preferences`.

**X7-5 · Place-name search (B94; M17; 08 §23 X7).**
- The floating search bar over the map with results in a card under it (S0-133, P1, the board); 05 M17's older
  "inside the full sheet" line is superseded.
- `search_places(p_query)` (authenticated, rate-limited like the other read RPCs): `places` of kind `landmark`, `meeting_point`, `highway_exit` and a new `locality` (B94 adds the enum value, forward-only); never a `campus_gate` and never a campus as the point. A locality row has its own name in `name`, its wider area in `locality`, and the `district` its boundary falls in (one of the nine of 02);
  at least 2 characters; matched on `private.search_key` (accents and case folded) with the existing trigram index;
  at most 8 results, each a label and its area, never an address.
- The localities are curated rows we seed from our own OpenStreetMap extract (the one the tiles and OSRM already
  use) at build time, with the ODbL attribution the About page already carries and a licence line for the derived
  data; no geocoder is called at run time, so no member input leaves our servers. Picking a result moves the map;
  the member still places the pin.

**X7-6 · Offline trip card (B96; M70; 05 §9.3).**
- As 05 §9.3 designs it: `offline.v1`, the TanStack persister (approved 14 Dec), encrypted like the session
  (`LargeSecureStore`'s AES-GCM, a key in SecureStore), written on each successful read of the member's trips,
  only for booked trips departing in the next 24 h; cleared on sign-out, on the trip's completion or cancellation,
  and 24 h after its departure. The chat queue of those trips becomes durable.
- Shows, for a passenger: the trip line, the pickup label and time, the promise, the driver's full name, the car (only with X1; the row is absent otherwise), and the first quick replies to the driver. For a driver: the trip line, the departure, and each booked passenger's full name, pickup label and time. A banner says when it was saved and that it may be out of date. The board draws the passenger's card.

**X7-7 · Admin stats (B95; 06 §9.14, CON-X7).** As 06 §9.14: numbers only, totals by role only, any count of 1 to 4
shown as "< 5", the role split hidden for a campus under 5 active members; `admin_stats(p_from, p_to,
p_campus_id)`. If X3's page is not built when B95 starts, B95 builds the page with the X7 metrics and X3 adds its own
later. Built with the console lane.

**X7-8 · Flags.** Each comfort behind its `features.*` key (seeded in b11b, `editable = false`); each step's
migration sets its key `editable = true`; all stay OFF until G-X7 (B97) turns them on in staging.

### Boards drawn by this pass

- M69 Saved rides (Android): docs/design/screens/M69-default-android.png
- M70 Offline trip card (Android): docs/design/screens/M70-default-android.png

The two boards are drawn in the app's own tokens (07 §3: navy `#232C69`, the neutral surfaces, Roboto, MDI glyphs)
from a throwaway HTML page rendered at 360 × 800 dp, like the canvas exports beside them; the default state only.
Their other states (empty, loading, error, long text, 200 % text, 320 dp) are checked on the built screens, as
S0-161 allows. M69: the M22 "Saved rides" row repeated, a count "2 of 5 saved", a delete button per row, one line
on how alerts work. M70: the offline banner (S-OFF's wording, with the time it was saved), the trip line, the
pickup range, the promise, the driver and the car, and the first quick replies to the driver.

### DR checks on what the pass changes

- DR-1: M69 has no primary action (it is a list; saving starts on M23); M70's only actions are the quick replies.
- DR-2: list rows, icon tiles, the strip and the chips are 07's components; no new colour, size or font.
- DR-3: the empty states are one line each (M69 "No saved rides yet. Save one from your search results.", M70 is
  not reachable without a saved card); loading and error follow S-LOAD and S-ERR; offline is M70 itself.
- DR-4: a 40-character driver name wraps on M70's Driver row; a two-line point label wraps on M69's second line.
- DR-5: checked on the built screens (S0-161).
- DR-6: M69's delete is 48 dp with the label "Delete saved ride to <campus>"; the chips are 40 dp tall inside a
  48 dp target.
- DR-7: the offline state is a word and an icon, not a colour.
- DR-8: `delete` (delete-outline), the bookmark for a saved ride (as M22), `offline` (wifi-off), the pin and
  `promise.ok` glyphs as elsewhere.
- DR-9: no drag; M17's search adds a typed way to move the map (2.5.7).
- DR-10: M17's search results are a list.
- DR-11: plain English; time ranges with 07 §8.4's thin spaces in the build; "Saved rides" (S0-91).
- DR-12: Help stays in Profile; M69 and M70 add no error of their own.
- DR-13: M70 shows only the member's own trip; the saved-ride, group-chat and instant-booking pushes stay generic
  on the lock screen (X7-1 to X7-3); the place search sends nothing outside our servers (X7-5).
- DR-14: no estimate on these screens beyond the core's promise; no wallet frame.

### Second opinion

Sonnet 5.5, on the first draft (the same day), checked against `main`. Taken:
- X7-3: the draft said a block between two members of a trip ends a booking; it does not between two passengers
  (03 §3.17, DL-9). Blocks are now filtered per pair inside the group. Also taken: one trigger for every
  booking-ending path, the topic rotation on roster loss, messages from the newest join only, a scoped report
  snapshot, the role-free push text, the 1:1 chat kept beside the group, full names over bubbles.
- X7-1: B33's accept body is driver-gated (`b33_accept.sql`), so the shared body takes the actor as a parameter;
  the double push to the driver (`request.created`, then a booking) is gone by making create-and-accept one call; no
  instant booking when the late-risk acknowledgement would be needed or another rider's pickup moves.
- X7-4: switches keyed by event type, since `saved_search.match` and `trip.security_cancelled` share
  `push.trip_update`; `rating.requested` can be muted (Reminders).
- X7-2: the daily cap per saved ride, no window across midnight, search's visibility rules.
- X7-5: `places.kind` has no `locality`; B94 adds it. The ODbL line for the seeded names.
Not taken: preferences as one `jsonb` map (typed columns keep the DTO, the inventory and the matrix explicit; a new
switch is a forward migration either way). Saved rides on by default stays, with the reason above.
