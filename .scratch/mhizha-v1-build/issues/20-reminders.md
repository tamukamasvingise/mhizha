# 20: Reminders

**What to build:** The phone shows a notification when a Customer's follow-up date comes, and once a week when there are changes and the last Backup is more than 7 days old. Spec sections 5 and 11. See the [spec](../../mhizha-v1/spec.md).

**Blocked by:** 05 Customers, Sites and Jobs, 17 Backup

**Status:** resolved

- [x] Notification permission asked when the first reminder is set, with a plain reason
- [x] Follow-up reminder on the date set on the Customer
- [x] Weekly Backup reminder only when something changed and the last Backup is more than 7 days old; Needs you shows it too
- [x] Reminders are set again after the phone restarts
- [ ] Not proven on phones that close background apps (Reminders on real phones is out of scope); the release checklist covers it

## Comments

Built on `build/20-reminders` (no upgrade step: everything is worked out from the records). `src/reminders`: `reminderPlan(db, clock)` gives follow-ups at 08:00 Harare on their day (none once that has passed; Needs you lists it) and, when a record changed after the last Backup the User said was saved (or after the first open), Backup reminders at the first 09:00 more than 7 days after it, then weekly, four ahead, counted from the Backup so re-planning never adds any. `backupReminder` feeds Needs you's last item, Make a Backup, which opens Back up and goes back Home. Logs, the install row, the update check, Backup answers and `review_period` rows do not count as changes. `setReminders` leaves Android holding exactly the plan; the app re-plans on open, on return and on going to the background, and after a follow-up or Backup answer. The first follow-up set (or Backup answered) shows "Allow reminders?" in plain words before Android 13+ asks; once per session, never after Android stops asking. expo-notifications 58.1.11 added; its boot receiver (RECEIVE_BOOT_COMPLETED, also on update) sets reminders again after a restart, and `build-apk.sh` now fails if the merged manifest lacks it or POST_NOTIFICATIONS. The launch check sets a follow-up (tomorrow when the calendar shows it, checking `dumpsys alarm`) and walks the permission sheet and Android's question on API 36. Not yet run in CI. Last box left for ticket 23: its S22 checklist's reminders line should check a follow-up and the weekly Backup reminder arrive with Mhizha closed for days, after a restart, and with battery saver on. Delivery is best effort (no exact-alarm permission), so a reminder may come late.

Code review fix round (branch `build/review-fixes`, review of build/v1 on 4 Dec 2026):

- Item 6: `plugins/no-push.js` removes what firebase-messaging 25.0.1 brings through expo-notifications (c2dm RECEIVE, WAKE_LOCK, ACCESS_NETWORK_STATE, FirebaseInstanceIdReceiver, FirebaseMessagingService and Expo's own, FirebaseInitProvider, ComponentDiscoveryService, the datatransport services and receiver). Local reminders need none of them. The launch check now opens `mhizha-test://self-test/reminder`, which sets a reminder 20 s ahead, sends Mhizha to the background and waits for Android to show it.

Resolved 2026-12-04: built and merged on `build/v1` (c45175a), with code review fixes from `build/review-fixes`. CI run 47301943649 passed: tests, APK, and the emulator and smoke checks on Android 10 and 16.
Still open by design: the release checklist checks phones that close background apps.
