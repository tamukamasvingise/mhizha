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

**Status:** open

- [ ] A Draft with no due date is due 7 days after issue, or after the days set in Settings
- [ ] An Overdue Invoice with a Payment shows Overdue and the amount Applied
- [ ] VAT windows are right across 28 and 29 February
- [ ] " 1 234.50 ", "$45", "45 USD" and "US$ 45" all read; nonsense still gets the same message
- [ ] No "USD" left in PDF or screen money text; the PDF tests are updated to "US$"
- [ ] Issuing a large total asks first; a test covers the fewer-than-five rule
- [ ] Typecheck and all tests pass
