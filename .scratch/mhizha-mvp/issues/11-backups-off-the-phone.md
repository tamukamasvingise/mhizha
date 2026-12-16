# 11: Backups off the phone

**What to build:** Backups leave the phone on their own, and the same records in use on two phones are noticed. See the [spec](../spec.md), Backups off the phone.

- **R3-1:** `src/backup/expo.ts:82`: Backups leave the phone only when shared by hand. Let the User pick a folder once, with Android's folder picker; it can be a memory card or a cloud folder on the phone. After changes, at most once a day, write the latest Backup there and keep the last few. The app makes no network calls. Show when the last copy was made, and say plainly if the folder is gone.
- **R3-2:** `src/backup/restore.ts`: on Restore, record the phone the records came from. Warn when Backups from two phones carry the same records and both have changed since.

**Blocked by:** 10

**Branch:** build/mvp-11-backups-off-the-phone

**Status:** open

- [ ] Picking a folder once makes a copy there after the next change, and at most once a day after that
- [ ] Settings shows when the last copy was made; a missing folder shows a plain message and a way to pick again
- [ ] A test restores a Backup from one phone onto another, changes both, and gets the warning
- [ ] Typecheck and all tests pass; the launch check and smoke run pass
