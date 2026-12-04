# 04: Setup

**What to build:** A new install offers Start new; the setup wizard walks the User through business details, Document numbers, Start date, Accounting period and the App lock question. Everything can be changed later in Settings. Spec section 4. See the [spec](../../mhizha-v1/spec.md).

**Blocked by:** 02 Database base

**Status:** resolved

- [x] First screen shows Start new and Restore from a backup (Restore is a later ticket; the button can say it is coming)
- [x] Business details: name, trading-as, what we do, phones, email, structured address, tax number, logo, brand colour (pale colours darkened for text), font, watermark, payment details, optional drawn signature
- [x] Starting number per Document type, locked once the first of that type is Issued
- [x] Start date (today by default) and Accounting period (monthly and January prefilled; a change applies from the next period)
- [x] App lock asked once, only if the phone has a screen lock; uses the phone's own lock; can be changed in Settings
- [x] Business details and the Accounting period are kept with the date each took effect

## Comments

Code review fix round (branch `build/review-fixes`, review of build/v1 on 4 Dec 2026):

- Item 12: `src/setup/dates.ts` is merged into `src/dates.ts`, the one dates module. `today()` is now the day in Harare (the Business's day), not the phone's own day; only the calendar picker's `plainDate`/`dateOf` use the phone's day.

Resolved 2026-12-04: built and merged on `build/v1` (c45175a), with code review fixes from `build/review-fixes`. CI run 47301943649 passed: tests, APK, and the emulator and smoke checks on Android 10 and 16.
