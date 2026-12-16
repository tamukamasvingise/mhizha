# 09: Saving money

**What to build:** A money save no longer re-reads the whole journal. See the [spec](../spec.md), Saving money.

- **SPD-5:** `src/ledger/index.ts` re-reads every entry on each money save. Keep running figures and update them with each entry, inside the same transaction.
- R7-1 (all database work on the screen's thread) comes after GA, and is out of scope here.

**Blocked by:** 01

**Branch:** build/mvp-09-saving-money

**Status:** open

- [ ] A test posts many entries, then checks that the running figures match a full re-read
- [ ] A failed save leaves the running figures unchanged
- [ ] Recording a Payment against the large sample database is faster, with times in the notes
- [ ] Typecheck and all tests pass
