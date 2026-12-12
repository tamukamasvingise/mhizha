# 06: The Payment, Credit and Refund rules out of the screens

**What to build:** As 05, for `payments/screens/PaymentScreen.tsx` (702 lines), `CreditParts.tsx` and `RefundScreen.tsx`: the amount received, how it splits across what is owed, Credit to use and the Refund amount and reason. Use the same shape as 05: typed text in, values or problems out, tested in Vitest. See the [spec](../spec.md), point 1.

**Blocked by:** 05

**Branch:** build/shape-06-payment-and-refund-forms

**Status:** ready-for-agent

- [x] No payments screen imports `parseUsd`
- [x] Every rule has a Vitest test at the new interface
- [ ] The launch check and smoke run pass unchanged
