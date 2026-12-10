# PSA-10912 — Cosmos EMR Demo: SE Feedback Improvements — Design Spec

Source: [PSA-10912](https://jira.imprivata.com/browse/PSA-10912) (Jira, status: Implementing)
Figma: "❇️ IPA - Client Specs" file `rcDVrcZWeTAsc9eUkOmcKF`
- [Verify / Schedule base state](https://www.figma.com/design/rcDVrcZWeTAsc9eUkOmcKF/%E2%9D%87%EF%B8%8F-IPA---Client-Specs?node-id=20081-19849&t=lmRWNU2MN6mTwqbs-0) — node `20081:19849`
- [Reset appointments — reset state](https://www.figma.com/design/rcDVrcZWeTAsc9eUkOmcKF/%E2%9D%87%EF%B8%8F-IPA---Client-Specs?node-id=22513-17881&t=lmRWNU2MN6mTwqbs-0) — node `22513:17881`
- [Reset appointments — error state](https://www.figma.com/design/rcDVrcZWeTAsc9eUkOmcKF/%E2%9D%87%EF%B8%8F-IPA---Client-Specs?node-id=22515-18938&t=lmRWNU2MN6mTwqbs-0) — node `22515:18938`

## Background

SEs run the Cosmos EMR demo at in-person events. Today the demo opens on
Identify with the Talk track sidebar showing, and the Schedule is empty on
most days because appointments only appear as a side effect of opening a
patient. Between attendees there is no quick way to put the schedule back to
a known state.

## Goal

Make the Schedule the demo's home screen. It always shows a fixed set of
demo appointments for today, and SEs get one-click controls to remove and
reset appointments between attendees.

## Landing and layout

- After sign-in, the EMR opens on the Schedule (`pages/schedule.html`).
  Opening the EMR root and closing the last patient tab also go to the
  Schedule.
- The right sidebar opens on **Reports**. Talk track stays one click away
  (tab in the same right-sidebar tab strip: Reports / Visit reports / Talk
  track / Identity — Identity tab shown disabled/greyed on this screen).

## Demo appointments

- A fixed roster of demo patients, each with one appointment at a fixed time
  today.
- The roster excludes the Identify scenario patient (Linda Moreno), who must
  have no appointment today.
- Demo appointments are reused day to day, not re-created, so each tenant's
  sandbox holds a constant number of them.
- Appointments a user adds appear in today's list.

## Schedule screen layout (per Figma node `20081:19849`)

Table: "Today's appointments" header row, right-aligned record count
("10 records"). Columns: **Date | Type | Patient | Description | Status**.

Header area above the table:
- Left: "Schedule" title + "View and manage today's **appointments**."
  subtext.
- Right: **Reset appointments** button (tertiary/outline style, white bg,
  dark-blue border/text) stacked above "Last updated: Today" caption,
  right-aligned.

Status column cell contents, one of:
- **Completed** pill (blue bg `#dbeafe`, text `#122d6b`) — for Done rows.
- **Cancelled** pill (grey bg `#f3f4f5`, text `#c92a2a`) — for Rescheduled
  rows.
- **Check in** button (secondary style, light-blue/grey bg `#e4eaf4`, dark
  border/text) — for Upcoming rows still awaiting check-in.
- Each status cell also has a small square icon button (delete/trash,
  outlined `#1a4f9c`) at the right edge of the cell — the per-row **Delete**
  control. Hovering it shows a "Delete row" tooltip (black bg, white text,
  pointer arrow) per node `22513:18223`.

Sample seed rows shown in the mock (10 total): times from 07:00 AM–06:00 PM,
types spanning New patient visit / Consultation / Wellness visit / Chronic
Care / Primary care / Cardiology / Dermatology / Orthopedics / Behavioral
health / Ophthalmology / Radiology / Follow-up / Consultation required,
statuses mixed Completed / Cancelled / Upcoming. One row's patient is
literally labeled **"Failed action"** at 03:30 PM / Ophthalmology — this is
the row reserved for demoing the Delete-failure simulation.

## Schedule actions

### Delete (per row)
- A demo appointment moves to the same time tomorrow (i.e., disappears from
  today's list; does not need to literally be written to tomorrow in a
  static prototype — removal from today is the observable behavior).
- A user-created appointment is permanently deleted.

### Reset appointments
- Returns every row on today's list to the **Check in** state (i.e., every
  status cell reverts to the "Check in" button / Upcoming state).
- Does not restore deleted rows.
- Per Figma node `22513:17881`, while/after a reset is in flight the
  **Reset appointments** button itself renders in a disabled visual state
  (grey bg `#ededed`, grey border `#b6b2b2`, grey text `#b6b2b2`) — use this
  as the button's momentary disabled/processing treatment, not a separate
  persistent mode.

### Failure state (applies to both Delete and Reset)
- A failed action shows an error and leaves the list unchanged.
- Per Figma node `22515:18938`, the error is a **top banner**, horizontally
  centered, anchored just under the header bar, overlapping the right
  sidebar's tab strip:
  - Background `#ffdbb1`, border `#7b460a`, rounded `3px`, min-width `300px`.
  - Warning icon (22px) on the left.
  - Title "**Couldn't update appointments**" (bold, 18px, `#7b460a`).
  - Subtitle "An error occurred, no changes were made" (12px, `#7b460a`).
  - Close (×) icon button top-right of the banner.
- This exact copy/layout is already implemented for Delete via
  `PatientTab.showBanner(...)` in `js/schedule2.js` (see
  `handleDeleteRow()`). The same banner call should be reused for a
  **Reset appointments** failure path — no new visual component needed.

## Non-functional requirements

- The Schedule renders without waiting on demo setup; demo rows may fill in
  a moment later on the first load of the day (not applicable to this
  static prototype's fixed roster — no network/seed delay to simulate).
- Normal loads add no requests beyond reading today's list.
- "Today" is the SE's local day.

## Acceptance criteria

- Signing in lands on the Schedule with the right sidebar on Reports.
- On a new day, every demo patient appears on today's Schedule; Linda Moreno
  does not.
- Repeated loads on the same day do not add appointments.
- Deleting a demo row removes it today (reappears tomorrow in the real
  system; out of scope to simulate day-rollover statically). Deleting a
  user-added row removes it permanently.
- After a check-in, Reset appointments returns that row to Check in.
- An appointment added from a patient's panel appears on today's Schedule.

## Out of scope (per ticket)

- Removing attendee-created patients and their biometric enrollments.
- Server-side daily seeding of the fixed roster (owned by `cosmos-ui`
  branch `feat/demo-schedule-seed`; revisit only if/when tenant-specific
  sandboxes land).

## Status vs. this prototype (`demo-experience-prototype`)

Already implemented:
- Landing/default-route changes to `schedule.html`.
- Right sidebar defaults to Reports.
- Header **Reset appointments** button + `handleResetAppointments`.
- Per-row Delete icon with demo-vs-user-row branching.
- Fixed fallback roster excluding Linda Moreno.
- Delete failure-banner simulation on the "Failed action" row.

Not yet implemented (the gap this spec closes):
- **Reset appointments has no failure-state simulation.** Add a
  `data-simulate-reset-failure`-style flag (mirroring the existing Delete
  flag) that short-circuits `handleResetAppointments()` and calls the same
  `PatientTab.showBanner({...})` with the copy above, leaving every row's
  state untouched.
- The Reset button's disabled/grey visual treatment during a reset (per
  node `22513:17881`) is not yet simulated — currently the button has no
  transient disabled state on click.
