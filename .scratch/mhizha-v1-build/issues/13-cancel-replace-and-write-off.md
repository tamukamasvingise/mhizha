# 13: Cancel, replace and Write-off

**What to build:** The User can cancel any Issued Document with a reason, cancel and replace an Invoice, and write off a remainder that will never be paid. Spec sections 6 and 10. See the [spec](../../mhizha-v1/spec.md).

**Blocked by:** 12 Credit and Refunds

**Status:** resolved

- [x] Cancelling needs a reason, counts on the day it is made, and posts the exact reverse
- [x] Cancelling an Invoice keeps its Payments and money Receipts, cancels its applied Receipts and returns money to the Deposit or Credit
- [x] Cancel and replace opens a Draft copy and suggests the released money
- [x] Cancelling a money Receipt cancels its Payment and reopens its Invoices; refused while the money is used or refunded, listing what to undo first; Refunds can be cancelled
- [x] CANCELLED stamp on every page with date, reason and replacement number, never adding a page; the original PDF is kept
- [x] Write-off with a reason, undoable, closes the Invoice; must be undone before later money is applied; reversed if its Invoice is Cancelled
- [x] Cancel and Write-off events added to the fast-check harness

## Comments

Built on `build/13-cancel-replace-and-write-off` (agent, 2026-12-03). Records in `src/corrections/` (Cancel of any Issued Document, Cancel and replace, Write-off and its undo), upgrade step 12 (`cancellation`, `write_off`, `cancelled_pdf`, `document.replaces_id`), the Rule 2 check on open, CANCELLED stamp in `src/pdf/`, harness events in `src/corrections/harness.ts`. Each box is proven by Vitest (`src/corrections/*.test.ts`, `src/pdf/*.test.ts`, the step 12 database check). Not yet run: the launch check's new Cancel and replace and Write-off steps and the CANCELLED PDF on a real WebView, which run only in GitHub Actions. Choices made: a money Receipt whose Deposit was moved to Credit (and not used) takes it back from the Credit instead of refusing; a Write-off also closes an Opening balance item owed, and is undone if the item is Cancelled; the CANCELLED copy is made again once the replacement is Issued, so it can print the replacement number (earlier copies are kept).

Code review fix round (branch `build/review-fixes`, review of build/v1 on 4 Dec 2026):

- Item 8: the spec's postings table now has "Paid money kept as Credit when its Invoice is Cancelled: Customers owe / Credit held" (`postings.paidToCredit`) and the Credit held / Deposits held row that a Receipt's Cancel uses to take back a Deposit moved to Credit (`creditToDeposit`).

Resolved 2026-12-04: built and merged on `build/v1` (c45175a), with code review fixes from `build/review-fixes`. CI run 47301943649 passed: tests, APK, and the emulator and smoke checks on Android 10 and 16.
