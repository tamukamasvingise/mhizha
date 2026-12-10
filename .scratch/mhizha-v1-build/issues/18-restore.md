# 18: Restore

**What to build:** The User restores a Backup on a new phone from the first screen, or replaces everything from Settings, and numbering carries on without reuse. Spec section 11. See the [spec](../../mhizha-v1/spec.md).

**Blocked by:** 17 Backup

**Status:** resolved

- [x] Restore from the first screen, or from Settings after a safety copy and typing RESTORE
- [x] Pick the file, enter the password, see the Business, backup date, counts and last number of each type
- [x] Ask for the last number of each type issued after the Backup; numbering continues from there
- [x] Older Backups are upgraded with the normal steps; newer ones refused: "Update Mhizha first, then restore"
- [x] Ledger checks run afterwards
- [x] Backup and Restore round trip tested on Node's SQLite and on the emulator

## Comments

Built on `build/18-restore` (agent, 2026-12-04). `src/backup/restore.ts` (plain TS): `unpackBackup` reads every entry into a staging place (the database as `mhizha-restore.db`, kept files in a staging folder; paths that would leave the document folder are refused as damaged) and opens it with `openDatabase`, so an older Backup is upgraded with the normal steps and a newer one refused ("Update Mhizha first, then restore."); `lastIssuedAfter` checks the numbers typed ("47", "0047" or "INV-0047"; blank = none); `replaceRecords`/`finishRestore` record the Restore, move the counters on, keep a safety copy (`mhizha.db.before-restore`, one kept until the next Restore), put the records in place, move the files in, reopen and run the checks on open. Upgrade step 16 (`restore`, `restore_missing`: the numbers issued after the Backup, for ticket 19's Review items; never changed or deleted). Screens: `src/backup/screens/RestoreScreen.tsx` from the first screen and from Settings > Backup > Restore from a backup (RESTORE typed first); `src/backup/expoRestore.ts` (file picker from expo-file-system, no new dependency). Choices made: a `backup` row (saved) is recorded for the restored Backup's date so the last backup and the reminder count from it; the restore tables are not changes for the Backup reminder; reminders are set again after a Restore. Proven by Vitest (`src/backup/restore.test.ts` round trip with Reviews, older and newer Backups, safety copy) and a new database check that also runs on expo-sqlite in the emulator self-test. The emulator run (database check and the launch check's Restore steps) is CI-only and not yet run, so the last box stays open. The file picker and a full Restore of a real file on a phone are not automated.

Resolved 2026-12-04: built and merged on `build/v1` (c45175a), with code review fixes from `build/review-fixes`. CI run 47301943649 passed: tests, APK, and the emulator and smoke checks on Android 10 and 16.
