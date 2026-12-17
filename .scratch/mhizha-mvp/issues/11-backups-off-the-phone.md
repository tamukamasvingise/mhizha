# 11: Backups off the phone

**What to build:** Backups leave the phone on their own, and the same records in use on two phones are noticed. See the [spec](../spec.md), Backups off the phone.

- **R3-1:** `src/backup/expo.ts:82`: Backups leave the phone only when shared by hand. Let the User pick a folder once, with Android's folder picker; it can be a memory card or a cloud folder on the phone. After changes, at most once a day, write the latest Backup there and keep the last few. The app makes no network calls. Show when the last copy was made, and say plainly if the folder is gone.
- **R3-2:** `src/backup/restore.ts`: on Restore, record the phone the records came from. Warn when Backups from two phones carry the same records and both have changed since.

**Blocked by:** 10

**Branch:** build/mvp-11-backups-off-the-phone

**Status:** done

- [x] Picking a folder once makes a copy there after the next change, and at most once a day after that
- [x] Settings shows when the last copy was made; a missing folder shows a plain message and a way to pick again
- [x] A test restores a Backup from one phone onto another, changes both, and gets the warning
- [x] Typecheck and all tests pass; the launch check and smoke run pass

## Comments

- Last box: typecheck and all tests pass; the launch check and smoke run need the emulators, so it stays open. Worth checking there: Android's folder picker keeps its permission after a restart, a copy lands in a memory-card and a cloud folder, and the new `replace` (rename) in `src/db/expo.ts` works in the launch check's Restore.
- The speed test now finds the index step by its number (22), not as the latest step.
- Also fixed (found by ticket 01): `src/backup/restore.ts` no longer deletes the records before the restored ones are written. It writes them beside the records and checks them, then renames them into place, which needs no free space. A test on a full phone keeps the records.
- Upgrade step 23 adds `this_phone` (this phone's ID, the folder for copies, the last copy) and `restore.from_phone`. A Restore keeps this phone's row.
- A copy in the folder counts as a saved Backup, so the weekly Backup reminder counts from it.
- CI run 50106625177 (commit 0013006): typecheck, all tests, the launch check (Back up and Restore included) and smoke run pass on both emulators.
