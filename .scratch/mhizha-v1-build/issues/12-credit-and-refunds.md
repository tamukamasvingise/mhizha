# 12: Credit and Refunds

**What to build:** Overpayments become Credit, the User can apply Credit to Invoices, and can refund unused Deposits or Credit. Spec section 6. See the [spec](../../mhizha-v1/spec.md).

**Blocked by:** 11 Deposits

**Status:** resolved

- [x] Overpayment becomes Credit after confirmation
- [x] Credit is suggested and applied only when the User agrees, with a "Credit applied" Receipt
- [x] Refund: amount up to what is held, date, method, reason; REF numbers and PDF; posts Deposits or Credit held / Money account
- [x] Deposits and Credit shown separately on the Customer screen, never set off silently
- [x] Credit and Refund events added to the fast-check harness

## Comments

Resolved 2026-12-04: built and merged on `build/v1` (c45175a), with code review fixes from `build/review-fixes`. CI run 47301943649 passed: tests, APK, and the emulator and smoke checks on Android 10 and 16.
