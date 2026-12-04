# 19: Re-entering after a restore

**What to build:** After a Restore the User accounts for every number issued after the Backup by entering it again or marking it Lost. Spec section 11 and Re-entering records after a restore. See the [spec](../../mhizha-v1/spec.md).

**Blocked by:** 16 Review and period-end adjustments, 18 Restore

**Status:** ready-for-agent

- [x] One Review item per type lists the missing numbers, each with Enter again and Mark as lost, open until every number is dealt with
- [x] Enter again opens a Draft set to that number with the original issue date between the Backup and the Restore; it posts on that date; the PDF says "Re-entered on … after a restore."
- [x] Receipts, Refunds and Quotations work the same way; Invoices are suggested first
- [x] "Details lost after a restore" one-line form with the real total
- [x] Mark as lost needs a reason, carries no money, and can be undone into Enter again

## Comments

Built on `build/19-re-entering-after-a-restore`. Upgrade step 17: `document.reentry_number` / `reentry_date` (lock once issued) and `lost_number` (undone once; one standing per number; a Lost number can't be issued and an issued one can't be Lost). `src/reentry/` holds the logic (`reentry(db, clock)`: `open()`, `markLost`, `undoLost`, `lost()`, `number()`); Documents `newReentry` / `setReentryDate` / `detailsLost`; a Payment's and a Refund's `reentry: { number, issueDate }`. Restore items come first in the Review (also before any period has ended, and on the Home card) and do not hold up finishing the period's Review. Lost numbers are listed at the end of the Review screen with Enter again; they are not shown in the Documents list. Vitest covers it (src/reentry/reentry.test.ts, db check "upgrade step 17"); the launch check can't reach it because a file Restore is not automated, and the db check has not yet run in CI.
