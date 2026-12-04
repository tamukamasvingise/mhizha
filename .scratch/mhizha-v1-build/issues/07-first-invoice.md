# 07: First Invoice

**What to build:** The User makes an Invoice with no Quotation, step by step (who, which Job, the lines, then check and issue), and sees what the Customer owes. Spec sections 3, 6, 7 and 9. See the [spec](../../mhizha-v1/spec.md).

**Blocked by:** 03 Money and ledger core, 04 Setup, 05 Customers, Sites and Jobs, 06 Price list

**Status:** resolved

- [x] Draft with no number, can be deleted; lines from the Price list or typed, editable per Document; one Discount
- [x] Issuing gives the next INV number, sets the issue date and time, locks it, keeps a frozen copy of Business, Customer, Site and Job details, and records tax status "not registered"
- [x] Issuing is blocked while the phone clock is earlier than the last recorded entry
- [x] Issuing posts Customers owe / Sales in the same save
- [x] Documents list (Drafts first, then newest Issued, with filters); Customer balance; Home shows "Customers owe you"
- [x] Due date defaults to the issue date; optional Order No.

## Comments

Code review fix round (branch `build/review-fixes`, review of build/v1 on 4 Dec 2026):

- Item 14: one `DOCUMENT_TYPES` map (setup/store.ts) gives each type code's name and plural; documents, the Invoice steps, the Preview, the Review's Draft item, Restore, Document numbers and Cancel use it.
- Item 10: the Check step says "Invoice to" (was "Bill to").

Resolved 2026-12-04: built and merged on `build/v1` (c45175a), with code review fixes from `build/review-fixes`. CI run 47301943649 passed: tests, APK, and the emulator and smoke checks on Android 10 and 16.
