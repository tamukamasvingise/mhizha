# 15: Money tab and Needs you

**What to build:** The Money tab shows the business's figures for any date range, Home's "Needs you" lists what to act on, and the VAT threshold warning appears when sales near the limit. Spec sections 3 and 7. See the [spec](../../mhizha-v1/spec.md).

**Blocked by:** 13 Cancel, replace and Write-off, 14 Opening balances

**Status:** resolved

- [x] Money: money received, invoiced sales, money owed, Deposits and Credit held, for any date range; never profit or cash in hand; applied Receipts never count as money received
- [x] Needs you: overdue Invoices, follow-ups due, and the other items the spec names
- [x] VAT threshold: last 12 months counting each sale at the earlier of issued or work finished; warns once at US$20,000 and once above US$25,000; says so if the months before the Start date were left blank
- [x] The VAT notice stays on Home until Got it, then shows only on Money

## Comments

Built on `build/15-money-tab-and-needs-you` (records in `src/money/` and `src/home/`, screens in `src/money/screens/MoneyTab.tsx` and Home in `src/documents/screens/Tabs.tsx`; upgrade step 13 `vat_notice_seen`). Money figures come from the journal: a Cancel counts on its day, so a range can show a Cancel of an earlier Invoice or Payment as taken off. "Needs you" holds follow-ups due, overdue Invoices, and Quotations expired with no answer or waiting for one; the Backup reminder joins it with ticket 20. Vitest and typecheck pass; the launch check's new Money steps have not yet run in CI.

Code review fix round (branch `build/review-fixes`, review of build/v1 on 4 Dec 2026):

- Item 7: the owner decided to keep Money's split of money received by Payment method (`byMethod`, one line per money account with money in the dates). The spec's Money line (section 3) now says so.

Resolved 2026-12-04: built and merged on `build/v1` (c45175a), with code review fixes from `build/review-fixes`. CI run 47301943649 passed: tests, APK, and the emulator and smoke checks on Android 10 and 16.
