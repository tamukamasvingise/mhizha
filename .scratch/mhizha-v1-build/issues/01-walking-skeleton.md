# 01: Walking skeleton

**What to build:** The Mhizha app opens on a phone with its shell: four bottom tabs (Home, Customers, Documents, Money), one New button, the Settings gear beside the Mhizha mark, and an empty screen on each tab that says what to do next. Light and dark follow the phone. Every push runs the tests and builds a `.test` APK. Spec sections 2 and 3. See the [spec](../../mhizha-v1/spec.md).

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] Expo SDK 58 + TypeScript app with pnpm; package `io.github.tamukamasvingise.mhizha.test`, minSdk 29
- [x] GitHub Actions runs Vitest and builds a `.test` APK (arm64-v8a, armeabi-v7a, x86_64) signed with the test key on every push
- [x] The emulator job installs the APK on Android 10 (2 GB) and current, and checks it launches to Home
- [x] The design tokens from Main screens prototype become the app's `DESIGN-SYSTEM.md`; one orange accent on greys
- [ ] Every screen passes the ui-standards bar in light and dark at the baseline 720p size

## Comments

Code review fix round (branch `build/review-fixes`, review of build/v1 on 4 Dec 2026):

- Item 16: the amount, `strong` and `problem` text styles are defined once in `src/ui/parts.tsx` (they were repeated on 15 screens).
- Item 17: the Mhizha mark now uses stroke 2, as DESIGN-SYSTEM.md says (app and site).
- Item 10: New's Invoice row says "Invoice a Customer for a Job" (was "Bill"); the Help row says "How to make Quotations and Invoices, take Payments, back up and restore".

Resolved 2026-12-04: built and merged on `build/v1` (c45175a), with code review fixes from `build/review-fixes`. CI run 47301943649 passed: tests, APK, and the emulator and smoke checks on Android 10 and 16.
Still open: "every screen passes the ui-standards bar" has no separate review-ui run; the code review checked the design rules only.
