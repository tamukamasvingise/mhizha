# 08: Shorter Document forms

**What to build:** The Job step that skips itself, and More details on the Invoice line, Price list item, Check and issue (Invoice and Quotation), Payment and Opening balance; the one-choice shortcuts on Payment and Refund; Quotation validity from the Business's days. See the [spec](../../mhizha-ux/spec.md), Fields per form.

**Blocked by:** 03

**Branch:** build/ux-08-shorter-document-forms

**Status:** in review

- [x] Job step: no Jobs opens on "What is the work?"; one open Job is chosen and shown on Check and issue; Site asked only with two or more Sites
- [x] Invoice line and Price list item: Unit behind More details; Quantity starts at 1
- [x] Check and issue, Invoice: Due date (issue date by default), Order No., Discount behind More details; the money fields show only when they apply
- [x] Check and issue, Quotation: Valid until, Deposit asked, Lead time, Discount behind More details; Valid until from the Business's days, summary "Valid 14 days"
- [x] Payment: "Pays INV-0012 · Change" when one thing is owed; Separate receipts behind More details
- [x] Refund: one held Deposit or Credit chosen, Amount filled
- [x] Opening balance: second page for old number, date, Note, Job
- [x] Money and ledger tests unchanged and green

## Comments

- Built on build/ux-08-shorter-document-forms, merged into build/v1 in PR #10. The Opening balance second page names the number and date "Invoice number" and "Invoice date" (the Glossary avoids "old invoice").
