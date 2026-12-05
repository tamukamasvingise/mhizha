# 21: Problem report and checks on open

**What to build:** The app checks its ledger every time it opens, and the User can send a plain-text problem report through the Share menu. Spec section 13. See the [spec](../../mhizha-v1/spec.md).

**Blocked by:** 02 Database base, 03 Money and ledger core

**Status:** resolved

- [x] On every open the ledger balances and the seven rules are checked; a failure is logged and shows a red banner "A check failed. Please send a problem report." without blocking work
- [x] Send a problem report in Settings and on the error screen makes `Mhizha problem report <date>.txt`: versions, phone model, Android version, error log, upgrade log, check results, record counts
- [x] The report holds no Customer details and the User can open it before sharing

## Comments

Code review fix round (branch `build/review-fixes`, review of build/v1 on 4 Dec 2026):

- Item 3: Rule 1 now checks its second equality as well: valid Payments - valid Refunds = money applied to active Invoices and open Opening balance items + unused Deposits + Credit - Credit held on the Start date. The spec line says so (money applied to Opening balance items and Credit from before the Start date were missing).
- Item 15: the checks keep their own copy of LIVE, with a comment saying why (a bug in the code they check must not hide itself from them).

Resolved 2026-12-04: built and merged on `build/v1` (c45175a), with code review fixes from `build/review-fixes`. CI run 47301943649 passed: tests, APK, and the emulator and smoke checks on Android 10 and 16.
