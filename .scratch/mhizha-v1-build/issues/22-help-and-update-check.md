# 22: Help and update check

**What to build:** The User can read the tutorials offline in Help and learns when a new version is ready. Spec sections 2 and 3. See the [spec](../../mhizha-v1/spec.md).

**Blocked by:** 04 Setup

**Status:** resolved

- [x] Help in Settings: make a Quotation, turn it into an Invoice, record a payment, make a Backup, Restore; warns that GitHub issues are public
- [x] Check for updates reads the version file on the GitHub Pages site
- [x] Automatic check at most once a day when the app opens with internet; a setting turns it off; nothing about the User is sent
- [x] Home banner "Mhizha 1.2 is ready. Make a Backup, then download." with Download, until updated or dismissed for that version

## Comments

Resolved 2026-12-04: built and merged on `build/v1` (c45175a), with code review fixes from `build/review-fixes`. CI run 47301943649 passed: tests, APK, and the emulator and smoke checks on Android 10 and 16.
