# 24: Emulator smoke run

**What to build:** On pull requests and tags, the emulator runs the main flow end to end on Android 10 and current. Spec section 14. See the [spec](../../mhizha-v1/spec.md).

**Blocked by:** 18 Restore

**Status:** resolved

- [x] adb run: setup, add a Customer, a Quotation, turn it into an Invoice, take a Payment, check a PDF is made and opens, Backup, Restore
- [x] Runs on Android 10 (2 GB) and current emulators on pull requests to main and release tags
- [x] No new tool beyond adb

## Comments

- 2026-12-04 (agent): Built `scripts/ci/smoke-run.sh` and a `smoke` job in `.github/workflows/ci.yml` (API 29 2 GB and API 36; runs on pull requests to main, `v*` tags and manual runs). It walks setup, a Customer with a Job, a Quotation marked Accepted and turned into INV-0001, a Payment with REC-0001, the Invoice PDF (copied out and checked as a whole PDF with a page; Share menu opens), a Backup through the Share menu, then a Restore from Settings of that Backup through the phone's file picker (Downloads): the records and the same PDF come back and a Customer added after the Backup is gone. The job uses Google APIs images, not Play Store ones, because the Backup and PDF sit in the app's private storage and only those images have `su`; the Backup is pulled while the app asks "Did you save the backup somewhere safe?". adb only, no Python. `src/ci/smokeRun.test.ts` checks the wiring on every push. The first two boxes need a CI run (manual run on the branch, or a pull request to main), so they are left unticked.

Code review fix round (branch `build/review-fixes`, review of build/v1 on 4 Dec 2026):

- Item 13: the adb helpers live once in `scripts/ci/adb-lib.sh`, sourced by launch-check.sh and smoke-run.sh; a test stops either script defining one again.

Resolved 2026-12-04: built and merged on `build/v1` (c45175a), with code review fixes from `build/review-fixes`. CI run 47301943649 passed: tests, APK, and the emulator and smoke checks on Android 10 and 16.
