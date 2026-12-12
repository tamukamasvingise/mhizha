# 05: The Invoice steps' rules out of the screen

**What to build:** The Quotation and Invoice steps screen (`documents/screens/InvoiceSteps.tsx`, 1,169 lines, 31 pieces of state) parses typed text and checks it itself: line quantity and price, Discount (percent or amount), Deposit asked, Deposit and Credit to apply, and the What is the work? step. Move these rules into a module beside `documents` that takes what was typed and returns either the values to save or the problems to show, for example `lineFrom(texts)`, `termsFrom(texts)` and `applyFrom(texts, held)`. The screen keeps only its state and layout. Test the new module in Vitest with the cases the launch check covers today, plus the edge cases (blank, `0`, `1,000.50`, more than is held). See the [spec](../spec.md), point 1.

**Blocked by:** 04

**Branch:** build/shape-05-invoice-steps-form

**Status:** ready-for-agent

- [ ] `InvoiceSteps.tsx` no longer imports `parseUsd`, `parseQuantity` or `parsePercent`
- [ ] Every rule the screen applied has a Vitest test at the new module's interface
- [ ] The launch check and smoke run pass unchanged
