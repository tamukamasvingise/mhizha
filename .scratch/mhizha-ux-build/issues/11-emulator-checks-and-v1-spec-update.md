# 11: Emulator checks, smoke run and v1 spec update

**What to build:** The launch check and smoke run on Android 10 and 16 prove this pass, and the v1 spec's look, setup and Customers sections describe the app as shipped. See the [spec](../../mhizha-ux/spec.md), Testing Decisions.

**Blocked by:** 00, 01, 02, 03, 04, 05, 06, 07, 08, 09, 10

**Branch:** build/ux-11-emulator-checks-and-spec

**Status:** in review

- [x] Quick start reaches Home with Restore offered
- [ ] New install to a shared Invoice PDF with at most 4 typed fields (hard check, counted)
- [x] Finish setting up card shows, and goes when hidden
- [x] More details opens; a filled field shows as a summary
- [x] A Suburb suggests its Town; a phone tag prints on the PDF
- [x] The signature is asked at the first Issue
- [x] No Expo template image in the APK
- [x] Backup, Restore, Deposits, Credit, Cancel and Write-off as today
- [x] Every changed screen screenshotted light and dark
- [x] v1 spec sections 3, 4 and 5 (and any other this pass changed) updated

**Open, for the owner:** the counted check is in the smoke run and fails on both emulators. The shortest way from a new install to a shared Invoice PDF takes 7 typed fields: Your name and Phone (quick start), the Customer's Name and Phone, What is the work?, then the line's Description and Unit price. That is 5 after the quick start. Reaching at most 4 needs a change to the app (for example, the first line's Description starting as the Job's "What is the work?"), or a change to the promise.
