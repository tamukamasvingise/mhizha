# 09: Saving money

**What to build:** A money save no longer re-reads the whole journal. See the [spec](../spec.md), Saving money.

- **SPD-5:** `src/ledger/index.ts` re-reads every entry on each money save. Keep running figures and update them with each entry, inside the same transaction.
- R7-1 (all database work on the screen's thread) comes after GA, and is out of scope here.

**Blocked by:** 01

**Branch:** build/mvp-09-saving-money

**Status:** done

- [x] A test posts many entries, then checks that the running figures match a full re-read
- [x] A failed save leaves the running figures unchanged
- [x] Recording a Payment against the large sample database is faster, with times in the notes
- [x] Typecheck and all tests pass

## Comments

- How: upgrade step 19 adds `ledger_balance`, debits less credits per account and Customer. A trigger on `journal_line` keeps it up to date, so it changes inside the same save and a failed save rolls it back. The step fills it from the existing journal. The core's entry check (`checkEntry`) now asks only for the balances the entry touches. `postEntry` and `reverseEntry` read the running figures and one entry, not the whole journal. `customerOwes`, `customerHeld` and `totalOwed` read the running figures too.
- Times: ticket 08's large sample database is not on build/mvp yet, so the test built its own large journal: 8,000 Invoice entries across 300 Customers on Node SQLite. Over 30 Payment saves (`postEntry`), two runs each: before, median 200 and 233 ms (slowest 338 and 499 ms); after, median 13.5 and 17.5 ms (slowest 32 and 153 ms). Run it again against the sample database once 08 lands.
- Outside scope: `src/corrections/index.ts` still calls `readJournal` once in its correction flow. A health check comparing `ledger_balance` with the journal might help later; the spec asks for the check in tests only.
- 2026-12-17: `src/corrections/index.ts` no longer reads the whole journal: it tries `reverseEntry` on each entry in turn, which checks only the balances it touches and saves nothing when refused.
