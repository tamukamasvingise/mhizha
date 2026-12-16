# 06: Reminders

**What to build:** Reminders open the right record, are set only when needed, and keep Customer names off the lock screen. See the [spec](../spec.md), Reminders.

- **R6-1:** `src/reminders/expo.ts`: tapping a reminder opens Home. Carry the Customer in the reminder's data and open that Customer.
- **R7-3:** reminders are set again on coming back, on leaving and on mount (the review only named leaving). Set them when the records they depend on change, and once at start.
- **R1-1:** `src/reminders/index.ts:36`: the text shown on the lock screen names the Customer. Leave the name out of the lock-screen text, and keep it inside the app.
- **2P-11:** `src/reminders/index.ts:63`: the backup check scans every table each time Home is drawn. Store the time of the last change and compare it with the last Backup.

**Blocked by:** none

**Branch:** build/mvp-06-reminders

**Status:** open

- [ ] Tapping a reminder opens its Customer
- [ ] Switching apps doesn't set reminders again; a change to the records does
- [ ] No Customer name appears in a reminder's lock-screen text
- [ ] The backup check reads one stored value; a test shows it is right after a change and after a Backup
- [ ] Typecheck and all tests pass
