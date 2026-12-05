# 16: Review and period-end adjustments

**What to build:** At the end of each Accounting period the User gets a plain-language Review, and the hidden period-end adjustments post. Spec section 9 and Accounting foundation. See the [spec](../../mhizha-v1/spec.md).

**Blocked by:** 15 Money tab and Needs you

**Status:** resolved

- [x] "Your October review is ready: 4 items" as an Open review card on Home, never a pop-up; can be opened any time
- [x] Plain sentences with buttons using only existing actions; can be done in parts; never blocks work; each answer kept with its date
- [x] Invoiced but not finished, and finished but not invoiced, adjustments dated the last day of the period and reversed on the first day of the next
- [x] Adjustments never change Documents, balances, the sales shown or the VAT total
- [x] Adjustment events added to the fast-check harness

## Comments

Built on `build/16-review-and-period-end-adjustments` (Vitest and typecheck pass; the launch check step that opens the Review from Money has not run in CI yet). Records in `src/review/` (`review(db, clock)`: `sweep`, `current`, `answer`, `act`, `answers`, `firstReady`), upgrade step 15 (`review_period`, `review_answer`, `period_adjustment`). Adjustments post with source `adjustment` and the journal's `adjustment` flag, one per Job, dated the last day of the period with a reversing entry on the first day of the next; while the period is open (until the end of the next period) a change in the facts withdraws both and posts again with the same dates. A new check on open checks them. Choices made: a Dropped Job gets no adjustment; "No charge" and "Both are real" hold for good, other answers for their period; the Review counts as finished once nothing is left to answer. Harness events and rules in `src/review/harness.ts`.

Resolved 2026-12-04: built and merged on `build/v1` (c45175a), with code review fixes from `build/review-fixes`. CI run 47301943649 passed: tests, APK, and the emulator and smoke checks on Android 10 and 16.
