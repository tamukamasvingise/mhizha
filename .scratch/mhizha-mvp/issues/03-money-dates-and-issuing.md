# 03: Money, dates and issuing

**What to build:** Make due dates, statuses and amounts right, and ask before issuing an unusual total. See the [spec](../spec.md), Payment terms, Overdue with a part payment, Money formatting and Large-total check.

- **2P-1:** `src/documents/issuing.ts:65` sets `dueDate = draft.dueDate ?? issueDate`. Add a Business setting, "payment due after N days" (default 7), next to the Quotation valid days in Settings. Use issue date plus N when the Draft has no due date. Issued Invoices keep their dates.
- **3P-6:** `src/core/status.ts:17`: Overdue hides a part payment. The status stays Overdue, and the list and Document screens show the amount Applied too.
- **3P-9:** `src/money/index.ts:60`: the VAT window is a day off on 29 February. Fix the date sums and test leap and non-leap years.
- **2P-10:** `src/core/amounts.ts:17`: accept spaces, "$", "US$" and "USD", before or after the number, as well as what is accepted now.
- **R8-1:** `src/core/amounts.ts:7`: the screen shows "US$" and PDFs show "USD". Use one formatter, writing "US$", everywhere.
- **R4-2:** in `issuing.ts`, ask the User to confirm before issuing a total over ten times their largest Issued Invoice. Make no check when there are fewer than five Issued Invoices.

**Blocked by:** none

**Branch:** build/mvp-03-money-dates-and-issuing

**Status:** done

- [x] A Draft with no due date is due 7 days after issue, or after the days set in Settings
- [x] An Overdue Invoice with a Payment shows Overdue and the amount Applied
- [x] VAT windows are right across 28 and 29 February
- [x] " 1 234.50 ", "$45", "45 USD" and "US$ 45" all read; nonsense still gets the same message
- [x] No "USD" left in PDF or screen money text; the PDF tests are updated to "US$"
- [x] Issuing a large total asks first; a test covers the fewer-than-five rule
- [x] Typecheck and all tests pass

## Comments

- "Payment due after" sits on the Settings page with the Quotation valid days (now titled "Quotations and Invoices"); it takes 0 to 365 days, 0 meaning the issue date. A new database step (19) adds the column with default 7; other tickets adding steps need to renumber after merging.
- The large-total check runs for Quotations as well as Invoices, comparing with the largest Issued Invoice; Cancelled Invoices are left out of both the count and the largest. The Issue sheet shows the warning, and issuing from it confirms.
- On screen, an Overdue Invoice part paid shows "US$40.00 Applied" under its status in lists and after its status on its own screen.
- The Receipt PDF's amount box keeps its label and number apart ("US$" then "120.00"); table headers read "(US$)".
- 2026-12-17: The Owner decided the large-total check stays on Quotations too. No change.
