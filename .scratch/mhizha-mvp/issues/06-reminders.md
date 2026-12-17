# 06: Reminders

**What to build:** Reminders open the right record, are set only when needed, and keep Customer names off the lock screen. See the [spec](../spec.md), Reminders.

- **R6-1:** `src/reminders/expo.ts`: tapping a reminder opens Home. Carry the Customer in the reminder's data and open that Customer.
- **R7-3:** reminders are set again on coming back, on leaving and on mount (the review only named leaving). Set them when the records they depend on change, and once at start.
- **R1-1:** `src/reminders/index.ts:36`: the text shown on the lock screen names the Customer. Leave the name out of the lock-screen text, and keep it inside the app.
- **2P-11:** `src/reminders/index.ts:63`: the backup check scans every table each time Home is drawn. Store the time of the last change and compare it with the last Backup.

**Blocked by:** none

**Branch:** build/mvp-06-reminders

**Status:** done

- [x] Tapping a reminder opens its Customer
- [x] Switching apps doesn't set reminders again; a change to the records does
- [x] No Customer name appears in a reminder's lock-screen text
- [x] The backup check reads one stored value; a test shows it is right after a change and after a Backup
- [x] Typecheck and all tests pass

## Comments

- Tapping a reminder on a real phone (cold start and while open) needs the emulator or a phone; the tests cover where the tap leads (`placeForReminder`).
- The stored time is upgrade step 19 (`records_changed`, kept by triggers). Tickets 03, 05 and 08 also add steps; whichever merges later renumbers its step. A step that adds a table of records must also run `movesLastChange` for it; a test fails if one is missed.
- Restore puts the Backup's own records, with their own stored time, in place, so the check after a Restore matches the old table scan.
- Full runs here had one different timeout each time (a Restore test at 12 s, the 500-entry error log check at 50 s) while other suites ran on the machine; each file passes on its own. Neither touches this ticket's code.
