# 17: Backup

**What to build:** The User makes a password-locked Backup file and saves it through the Share menu. Spec section 11. See the [spec](../../mhizha-v1/spec.md).

**Blocked by:** 13 Cancel, replace and Write-off

**Status:** resolved

- [x] Back up in Settings makes one file (`Mhizha backup 2026-11-26 14-30.mhizha`) with every record, PDF, logo and setting; the app keeps no copy
- [x] Password at least 8 characters, typed twice the first time, kept in secure storage, shown after the phone's lock, changeable for new Backups
- [x] "Did you save the backup somewhere safe?": Yes records the date, No shows Not backed up
- [x] A failure says why in plain words, leaves no half-made file and is logged
- [x] Android's own app backup is turned off
- [x] Backup round trip tested on Node's SQLite every push

## Comments

Built on `build/17-backup` (agent, 2026-12-03). Records and file in `src/backup/` (`format.ts` the file layout, `kdf.ts` PBKDF2-SHA256 in plain TS, `index.ts` makeBackup and the answers, `expo.ts` the phone side, `screens/BackupScreen.tsx`), upgrade step 14 (`backup`: one row per answer; step 13 is ticket 15's), `plugins/no-android-backup.js` (data extraction rules on top of `allowBackup: false`), new dependency `expo-secure-store` for the password. The file holds the whole database (VACUUM INTO, so every table, including ones later steps add, is carried with no code change) and every file in the `file` table. Proven by Vitest (`src/backup/*.test.ts`: round trip on Node SQLite with Cancellations, Write-offs, CANCELLED copies and VAT notices; wrong password, damaged, cut-off and newer files; failure wording and logging; Android backup config). The launch check's Back up steps, the Share menu and secure storage on a real phone run only in GitHub Actions and are not yet run. Choices made: a kept file missing on the phone is left out and logged by ID rather than failing the whole Backup; the password's key is made once when the password is set (slow, 200,000 PBKDF2 rounds) and kept beside it in secure storage, so each Backup starts at once; the temporary file is deleted once the User answers "Did you save the backup somewhere safe?" (the receiving app may still be reading it when the Share menu closes), on failure, and on opening Back up.

Resolved 2026-12-04: built and merged on `build/v1` (c45175a), with code review fixes from `build/review-fixes`. CI run 47301943649 passed: tests, APK, and the emulator and smoke checks on Android 10 and 16.
