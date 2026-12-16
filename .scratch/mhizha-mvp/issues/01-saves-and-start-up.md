# 01: Saves and start-up

**What to build:** Fix the four ways a save or the app's start can go wrong. See the [spec](../spec.md), Saves and start-up.

- **R9-2** (High; the review rated it Low): in `src/db/database.ts` (`makeDb`, `transaction`), if `COMMIT` throws, the catch runs `depth--` a second time. That leaves `depth` at -1, so every later save fails until restart. The review gave a different reason. Keep `depth` right on every path, including a failed `COMMIT`, `RELEASE` or `ROLLBACK`.
- **3P-3:** an upgrade step that fails, for example on a full phone, must not open on empty records. Stop on a clear message, roll the upgrade back and keep the old records.
- **2P-9:** `src/App.tsx:37` restarts the whole app on errors that aren't fatal. Show and log those instead, and keep the restart for fatal ones.
- **SPD-7:** switch SQLite to WAL mode when the database opens.

**Blocked by:** none

**Branch:** build/mvp-01-saves-and-start-up

**Status:** open

- [ ] A test makes `COMMIT` fail once, and the next save works
- [ ] A test fails an upgrade step part-way, and the old records and version are still there, with a message for the User
- [ ] An error that isn't fatal shows a message and the app carries on; a fatal error still restarts
- [ ] The database opens in WAL mode, and a test reads `journal_mode`
- [ ] Typecheck and all tests pass
