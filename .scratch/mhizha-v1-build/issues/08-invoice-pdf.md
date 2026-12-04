# 08: Invoice PDF

**What to build:** An Issued Invoice has an A4 PDF in the reference layout that the User can share; a Draft can be previewed marked DRAFT. Spec section 10. See the [spec](../../mhizha-v1/spec.md).

**Blocked by:** 07 First Invoice

**Status:** resolved

- [x] One A4 layout made with expo-print; the app does its own pagination, with "continued" headers and "Page n of N"
- [x] Letterhead, Customer beside Site / Job, lines table, totals with the sum in words, blank VAT row, payment details, signature line, footer
- [x] Empty optional fields are left off; Business colour, font and watermark applied
- [x] Made once at issue, kept as a file with a checksum, never overwritten; Drafts rebuilt on each preview and can't be shared
- [x] Shared through the Share menu
- [x] PDF content tested through the page it is made from (totals, number, Discount, VAT)

## Comments

Code review fix round (branch `build/review-fixes`, review of build/v1 on 4 Dec 2026):

- Items 9 to 11: the PDF prints "Quotation ref." (field `quotationRef`, was "Quote ref."), "Invoice to" (was "Bill to") and "Site" for the Site's name and address (field `site.nameAndAddress`, was "Location"). The spec's PDF line says "Quotation ref." too. A Site's "Contact" (the person to ask for at the Site) is not the Customer, so it keeps its label.

Resolved 2026-12-04: built and merged on `build/v1` (c45175a), with code review fixes from `build/review-fixes`. CI run 47301943649 passed: tests, APK, and the emulator and smoke checks on Android 10 and 16.
