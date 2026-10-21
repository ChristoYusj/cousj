# Hallway test 1 (D10)

| | |
|---|---|
| Status | Kit ready, test not run yet (Wed 21 Oct 2026) |
| Rule | `07-ui-design-system.md` §12.1 D9 and D10; §12.6 item 5 |
| Prototype | The private claude.ai page "CoUSJ Prototype": https://claude.ai/artifact/Jbd6ZWq6SFH1tddMbgya1N (private: share it from the page's Share menu before the test) |
| What it shows | 22 Android frames (360 × 800) exported from the canvas, linked by invisible tap areas. No screen is invented: every step is an exported frame |
| Data | Fictitious only. The people on the frames (Karim Haddad, Maya Khoury, Rita Saad, Elie Nassar) are personas |

## 1. Goal and pass rule

The goal is to see whether people outside the project can do the five core tasks on the prototype, alone.

- **Pass rule, per task:** at least 4 of the 5 people finish it without help (D10).
- **Tap target:** 3 taps or fewer per core action (§12.6 item 5). The prototype counts the taps. Two tasks are already over the target by design (T1 and T5, see their facilitator notes). Record them anyway.
- **Problems:** every problem seen is fixed in the mock-ups or logged with a reason (D10). Use the problem log in §9.
- §12.6 item 5 is met only when all five tasks pass and the problem log has no open line.

"Without help" means the person reaches the task's end screen and the moderator gave no hint. Reading the task card again, word for word, is not help. Pointing back after a gap of the prototype is not help when the task's facilitator note says to do it (T5). Note it in the problem log as a prototype problem.

## 2. Who to recruit

- **5 people**, not only classmates.
- **At least one teacher-like profile:** someone who teaches, or who has a teacher's age and phone habits.
- **At least one PSG-staff-like profile:** general-services staff, or someone with the same habits (C-03). This person may use apps less, or use a low-end Android phone.
- Mix drivers and non-drivers if you can. Anyone can play the driver in T1 and T3.
- Nobody who has seen the mock-ups or the canvas.
- **No names in the repo.** Each person is P1 to P5 with a profile type: Student, Teacher-like, PSG-staff-like or Other USJ. Do not write down a name, a phone number, a faculty or a photo. Do not keep a list that links a code to a name.

## 3. Setup

- **The prototype link** on a phone. An Android phone is best, because the frames are Android. With an iPhone, say once: "The screens are drawn for Android. The iPhone version looks a little different."
- Open the link before the person arrives. On the start page, choose the participant (P1 to P5). Leave **Show tap areas** off.
- **A quiet place** where nobody else watches or helps.
- **About 15 minutes** per person: 2 to set up, about 10 for the five tasks, 3 for the closing questions.
- **Verbal consent.** Read this line and wait for a yes: "I am testing a design for a USJ carpool app, not you. It takes about 15 minutes. I will take notes, but not your name. You can stop at any time. Is that OK?"
- **No recording** unless the person agrees out loud. If they agree, film the phone screen only, never the face. Recordings never go in the repo.
- This sheet (printed or on a second device) and a pen.

How the prototype counts:

- **Taps:** taps on a tap area that changed the screen. Compare them with the happy path shown next to them.
- **Misses:** taps on the screen that hit nothing.
- **Seconds:** from the moment the person taps Start to the end screen, or to "I'm stuck".
- The results table on the start page keeps every run of this browser tab, with the screens visited in order. It is lost when the tab closes. After each person, tap **Copy results** and paste the table into §8.

## 4. Moderator script

**Before the tasks** (say it in your own words):

"Thank you for helping. You will see screens of a carpool app for the USJ community. A driver who already goes to a campus offers seats, and others ride along. I will read you five short tasks. Use the screens as you would use the app. Please say what you think as you go: what you look for, what you expect, what surprises you. There are no wrong answers. If something is hard, that is what I need to find. I cannot help you during a task."

**For each task, T1 to T5 in order:**

1. On the start page, tap **Start T1** (or the next task). The phone shows the task card and a Start button.
2. Read the card aloud, exactly as written. Give the phone. The person taps **Start**.
3. Watch and take notes. Say nothing, except:
   - when they go quiet: "What are you thinking?"
   - when they ask you how to do something: "What would you do if I were not here?"
   Do not point, nod, or name a button.
4. **Stop the task** when one of these happens:
   - the page shows "Task done" (they reached the end screen);
   - they say they are stuck or want to stop: tap **I'm stuck**, then **Yes, stop the task**;
   - 3 minutes pass with no progress, or they ask for help a second time: tap **I'm stuck**, then **Yes, stop the task**.
   A stopped task counts as "not done without help".
5. Ask one question: "Was anything unexpected?" Write down what they say.
6. Tap **Next task** and go on.

If the person gets lost on a screen with no way back, open the task bar (**Show task**) and tap **Go back to the first screen**. The taps and the time keep counting. Note it in the problem log.

**After the five tasks:**

- "What was the hardest part?"
- "Would you use something like this to get to campus? Why?"

Thank the person. Copy the results (§3), then fill the notes sheet while you still remember.

## 5. The five task cards

Read each card aloud exactly as written. The facilitator note is for you only: it gives the end screen, the happy path and the gaps of the prototype.

### T1. Publish a commute (as a driver)

> You drive from Zouk Mosbeh to CST Mar Roukoz every Monday. You leave at 07:30 and want to be there by 07:55. Your car has 3 free seats. Starting Monday 12 October, let other people from USJ ride with you every Monday.

Facilitator note: Success: the page "Your trip is published" with "Mon 12 Oct, then every Monday · To CST Mar Roukoz". Happy path, 5 taps: Offer a ride, the Every week switch (turn it on), Next, Next, Share my location. In the app there is one more tap, Publish, on the review page. That page was not exported for Android, so the second Next opens the live-location sheet that comes after Publish. Taps per core action: 1 tap from Home opens the form; publishing a weekly trip takes 6 taps in the app, over the 3-tap target (the 3-step form is a design decision, S0-100). Everything is pre-filled; the tester does not need to change the times or the seats. If the tester taps Next without turning on Every week, the prototype goes on anyway: mark the "every Monday" part as failed. "Not now" on the location sheet does nothing here (in the app it goes back to the review and nothing is published). The prototype assumes the tester already confirmed they can drive (no attestation page) and already answered the notifications question.

The prototype flags the switch for you: the result panel says "Every week was on" or "Every week was off", and the results table says "Done, Every week off".

### T2. Find a ride and request a seat (as a passenger)

> You need to be at CST Mar Roukoz by 07:55 on Monday 12 October. Find a driver who already goes there that morning, and ask Karim Haddad to take you.

Facilitator note: Success: Karim's trip page with "Request pending" and "Withdraw request". Happy path, 6 taps: Where to?, CST Mar Roukoz (Recent or All campuses), Search, Karim Haddad's card, Request a seat (in the bar), Request a seat (in the sheet). Shortcut, 5 taps: the CST Mar Roukoz marker on the Home map skips the campus list. Taps per core action: finding the ride takes 3 taps from Home (meets the target); asking for the seat takes 3 taps from the results (6 from Home). The pickup point, the day and the time are pre-filled. Post my request, Rita Saad's card and the other campuses are dead in the prototype: note them as wrong turns.

### T3. Accept a ride request (as a driver)

> You drive to CST Mar Roukoz on Monday 12 October. Maya Khoury wants to ride with you that day. Say yes to her.

Facilitator note: Success: your trip page for Mon 12 Oct with Maya Khoury listed under "Passengers". Happy path, 3 taps: Requests (tab), Maya Khoury's card, Accept. Also a success, 3 taps: the bell, "Maya Khoury asks for a seat", Accept. Taps per core action: 3 from Home (meets the target). Elie Nassar's and Rita Saad's cards and Decline are dead in the prototype.

### T4. Message the driver (as a passenger)

> You have a seat in Karim Haddad's car to CST Mar Roukoz on Monday 12 October. Ask Karim if he can pick you up 5 minutes later. You don't need to finish writing.

Facilitator note: Success: the tester opens the conversation with Karim Haddad (header "Mon 12 Oct · To CST 07:30") and taps the text field at the bottom. The prototype stops there: no frame shows typed text or a sent message, so ask the tester to say aloud what they would write. Happy path, 2 taps to the conversation: Chats (tab), Karim Haddad's row; then 1 tap on the field (in the app, typing and Send follow). Also a success, 3 taps: Trips (tab), the Mon 12 Oct "To CST Mar Roukoz" card, "Message the driver". Taps per core action: 2 or 3 from Home to the conversation (meets the target). The field and the send button are not live in the prototype.

The prototype shows "Task done" as soon as the conversation opens, so the counted taps stop there. Ask the person to show you where they would type, and to say what they would write. Note both.

### T5. Cancel a booked seat (as a passenger)

> You have a seat in Karim Haddad's car to CST Mar Roukoz on Monday 12 October. Your plans changed and you will not go that day. Give your seat back so someone else can have it.

Facilitator note: Success: Karim's trip page with the message "Seat cancelled. Karim Haddad was notified." Happy path, 4 taps: Trips (tab), the Mon 12 Oct "To CST Mar Roukoz" card (Confirmed), the strip "Departure moved … Review", Cancel for free. In the Android frames the only way to cancel is through the driver's change (the strip): the "Cancel my seat" row at the foot of the sheet was drawn only on iPhone. If the tester tries to open the sheet (the chevron or the handle), count it as a wrong turn caused by the prototype, not the design, and point them back. In the app, a confirmation sheet adds 1 tap ("Cancel my seat"; its free version was not exported). Taps per core action: 2 from Home to the trip and 2 more to cancel: 4 in the prototype, 5 in the app, over the 3-tap target. Also a success, 4 taps: the bell, "Karim changed Monday's trip", Review, Cancel for free. "Keep my seat" is dead in the prototype.

## 6. Notes sheet, one per participant

Fill one block per person. "Done without help" is yes only when the page showed "Task done" and you gave no hint (§1). Taps, misses and seconds come from the prototype's results table. The happy path is in brackets.

### P1

| | |
|---|---|
| Profile type | Student / Teacher-like / PSG-staff-like / Other USJ |
| Drives a car | yes / no |
| Daily phone | Android / iPhone |
| Date | |
| Verbal consent | yes |
| Recording | none / screen only, agreed |

| Task | Done without help | Taps (happy path) | Misses | Seconds | What they said | Problems seen |
|---|---|---|---|---|---|---|
| T1 | yes / no | (5) | | | | |
| T2 | yes / no | (6; 5 by the map) | | | | |
| T3 | yes / no | (3) | | | | |
| T4 | yes / no | (2; 3 by Trips) | | | | |
| T5 | yes / no | (4) | | | | |

- T1, Every week turned on: yes / no
- T4, where they would type, and what they would write:
- Hardest part:
- Would they use it, and why:

### P2

| | |
|---|---|
| Profile type | Student / Teacher-like / PSG-staff-like / Other USJ |
| Drives a car | yes / no |
| Daily phone | Android / iPhone |
| Date | |
| Verbal consent | yes |
| Recording | none / screen only, agreed |

| Task | Done without help | Taps (happy path) | Misses | Seconds | What they said | Problems seen |
|---|---|---|---|---|---|---|
| T1 | yes / no | (5) | | | | |
| T2 | yes / no | (6; 5 by the map) | | | | |
| T3 | yes / no | (3) | | | | |
| T4 | yes / no | (2; 3 by Trips) | | | | |
| T5 | yes / no | (4) | | | | |

- T1, Every week turned on: yes / no
- T4, where they would type, and what they would write:
- Hardest part:
- Would they use it, and why:

### P3

| | |
|---|---|
| Profile type | Student / Teacher-like / PSG-staff-like / Other USJ |
| Drives a car | yes / no |
| Daily phone | Android / iPhone |
| Date | |
| Verbal consent | yes |
| Recording | none / screen only, agreed |

| Task | Done without help | Taps (happy path) | Misses | Seconds | What they said | Problems seen |
|---|---|---|---|---|---|---|
| T1 | yes / no | (5) | | | | |
| T2 | yes / no | (6; 5 by the map) | | | | |
| T3 | yes / no | (3) | | | | |
| T4 | yes / no | (2; 3 by Trips) | | | | |
| T5 | yes / no | (4) | | | | |

- T1, Every week turned on: yes / no
- T4, where they would type, and what they would write:
- Hardest part:
- Would they use it, and why:

### P4

| | |
|---|---|
| Profile type | Student / Teacher-like / PSG-staff-like / Other USJ |
| Drives a car | yes / no |
| Daily phone | Android / iPhone |
| Date | |
| Verbal consent | yes |
| Recording | none / screen only, agreed |

| Task | Done without help | Taps (happy path) | Misses | Seconds | What they said | Problems seen |
|---|---|---|---|---|---|---|
| T1 | yes / no | (5) | | | | |
| T2 | yes / no | (6; 5 by the map) | | | | |
| T3 | yes / no | (3) | | | | |
| T4 | yes / no | (2; 3 by Trips) | | | | |
| T5 | yes / no | (4) | | | | |

- T1, Every week turned on: yes / no
- T4, where they would type, and what they would write:
- Hardest part:
- Would they use it, and why:

### P5

| | |
|---|---|
| Profile type | Student / Teacher-like / PSG-staff-like / Other USJ |
| Drives a car | yes / no |
| Daily phone | Android / iPhone |
| Date | |
| Verbal consent | yes |
| Recording | none / screen only, agreed |

| Task | Done without help | Taps (happy path) | Misses | Seconds | What they said | Problems seen |
|---|---|---|---|---|---|---|
| T1 | yes / no | (5) | | | | |
| T2 | yes / no | (6; 5 by the map) | | | | |
| T3 | yes / no | (3) | | | | |
| T4 | yes / no | (2; 3 by Trips) | | | | |
| T5 | yes / no | (4) | | | | |

- T1, Every week turned on: yes / no
- T4, where they would type, and what they would write:
- Hardest part:
- Would they use it, and why:

## 7. Summary

Check the recruiting rule first: at least one Teacher-like and one PSG-staff-like profile, and not only classmates.

| | P1 | P2 | P3 | P4 | P5 |
|---|---|---|---|---|---|
| Profile type | | | | | |

One line per task. In the P columns write ✓ (done without help) or ✗.

| Task | P1 | P2 | P3 | P4 | P5 | Done without help (of 5) | Passes (4 or more) | Median taps (happy path) | Median seconds | Taps per core action (target 3 or fewer) |
|---|---|---|---|---|---|---|---|---|---|---|
| T1 | | | | | | | | (5) | | Over by design: 6 in the app (S0-100) |
| T2 | | | | | | | | (6) | | 3 to find, 3 to ask |
| T3 | | | | | | | | (3) | | 3 |
| T4 | | | | | | | | (2) | | 2 or 3 |
| T5 | | | | | | | | (4) | | Over: 4 in the prototype, 5 in the app |

## 8. Results copied from the prototype

Paste the table from **Copy results** here after each person. It holds the screens visited in order, which helps to fill the problem log.

## 9. Decision rule and problem log

- A task **passes** when 4 or 5 people did it without help. With 3 or fewer, it **fails**.
- Every problem seen gets one line below, even when only one person hit it. Group the same problem seen by several people on one line.
- Each line ends with a decision: **fixed** in the mock-ups (name the board and the frame, and the `review-log.md` entry), or **logged** with a reason (why it stays as it is).
- A problem caused by the prototype, not by the design (a frame that was not exported, a dead area the notes name), is logged as "prototype". It does not count against the design.
- A tap count over the target is a problem line too, unless the design already decided it (T1, S0-100). Then cite the decision.
- If a task fails, fix the screens and test that task again with new people in a second round (`hallway-test-2.md`). §12.6 item 5 is not met until every task passes.

Severity: **blocks** (the person could not finish), **slows** (wrong turns or hesitation, but they finished), **cosmetic** (a remark, no effect on the task).

| # | Task | Seen by | What happened | Cause (design / prototype) | Severity | Decision: fixed (where) or logged (reason) |
|---|---|---|---|---|---|---|
| 1 | | | | | | |

## 9b. Pre-test with AI personas (Wed 21 Oct 2026; not the hallway test)

Before the real test, three AI personas played testers on the prototype in a headless browser, each with only the task cards: a 54-year-old teacher who drives, a 38-year-old PSG staff member who does not drive, and a 19-year-old first-year student. This does not count toward §12.6 item 5; it only finds problems early.

All three finished all five tasks: T1 in 5 taps, T2 in 6 to 8, T3 in 3, T4 in 2, T5 in 4. What they hit, for the real test to watch:

| # | Task | What happened | Cause | Decision |
|---|---|---|---|---|
| P1 | T5 | No visible "Cancel my seat" on the booked trip; cancel is reachable only through the "Departure moved" strip | prototype: the Android frame of the passenger's trip page with its cancel row (S0-110) was not drawn; the iPhone one exists | logged: draw the Android frame before the test, or accept the strip path for this round |
| P2 | T2 | The "Saved rides" row matched the task and did nothing | prototype | fixed in the prototype: it now opens the results |
| P3 | T1 | "Share my location" published the trip with no review step | prototype: the Android review page (M20) was not drawn, so the bridge skips it | logged: prototype |
| P4 | all | Places and times differ between frames (Gemmayzeh, Dekwaneh, Jal el Dib; 07:15 and 07:30) | design: the boards were drawn at different times | logged: align the fictitious data when the boards are next edited |
| P5 | T1, T2, T5 | More than 3 taps (5, 6, 4) | design: T1's three-step form is S0-100; T2 is 3 taps to find and 3 to ask | logged: T1 decided; T2 and T5 to watch in the real test |
| P6 | T3, T5 | Weak confirmation after Accept and after cancelling | design | logged: to watch in the real test |
| P7 | T2 | "Post my request" competes with choosing a driver's card | design | logged: to watch in the real test |
| P8 | T1 | The live-location sheet is long legal text in a small box | design (S0-103) | logged: to watch in the real test |

## 10. Outcome

| | |
|---|---|
| Tasks passed | _ of 5 |
| Open problem lines | |
| §12.6 item 5 met | yes / no |
| Recorded in `docs/decisions-log.md` | |
