# 02: Database base

**What to build:** The app keeps its records in SQLite and upgrades them safely: on first open after an update it makes a safety copy, runs the numbered upgrade steps, and returns to the copy if a step fails, saying so in plain words. Unexpected errors show a plain screen instead of crashing. Spec sections 12 and 13. See the [spec](../../mhizha-v1/spec.md).

**Blocked by:** 01 Walking skeleton

**Status:** resolved

- [x] Upgrade steps are numbered, forward-only, tracked by `PRAGMA user_version`, each in its own transaction, logged in `upgrade_log`
- [x] A safety copy is made with `VACUUM INTO` and opened to check it before upgrading; a failing step returns to the copy
- [x] Every record gets a UUID v7, the install ID, created and last-changed times and a change counter; foreign keys are enforced
- [x] Error log on the phone, IDs only, never record contents, last 500 entries
- [x] Unexpected errors show "Something went wrong. Your records are safe." with Restart and Send a problem report (the report itself comes later)
- [x] Upgrade tests run on Node's built-in SQLite every push and on the real expo-sqlite in the emulator job

## Comments

Code review fix round (branch `build/review-fixes`, review of build/v1 on 4 Dec 2026):

- Item 18, skipped on purpose: `FROM document` reads are spread over 12 modules and `(db, clock)` opens 11 factories. A refactor that large before v1 risks more than it gains. Follow-ups after v1: one Documents read model; one place that builds the factories from `(db, clock)`.

Resolved 2026-12-04: built and merged on `build/v1` (c45175a), with code review fixes from `build/review-fixes`. CI run 47301943649 passed: tests, APK, and the emulator and smoke checks on Android 10 and 16.
