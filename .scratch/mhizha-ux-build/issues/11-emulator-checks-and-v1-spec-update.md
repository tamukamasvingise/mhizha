# 11: Emulator checks, smoke run and v1 spec update

**What to build:** The launch check and smoke run on Android 10 and 16 prove this pass, and the v1 spec's look, setup and Customers sections describe the app as shipped. See the [spec](../../mhizha-ux/spec.md), Testing Decisions.

**Blocked by:** 00, 01, 02, 03, 04, 05, 06, 07, 08, 09, 10

**Branch:** build/ux-11-emulator-checks-and-spec

**Status:** in review

- [x] Quick start reaches Home with Restore offered
- [x] From Home, a shared Invoice PDF with at most 4 typed fields (hard check, counted from Home; the quick start's 2 reported apart)
- [x] Finish setting up card shows, and goes when hidden
- [x] More details opens; a filled field shows as a summary
- [x] A Suburb suggests its Town; a phone tag prints on the PDF
- [x] The signature is asked at the first Issue
- [x] No Expo template image in the APK
- [x] Backup, Restore, Deposits, Credit, Cancel and Write-off as today
- [x] Every changed screen screenshotted light and dark
- [x] v1 spec sections 3, 4 and 5 (and any other this pass changed) updated

**Owner's decision (2026-12-10), on the 4 typed fields:** the first smoke run counted 7 from a new install (Your name and Phone in the quick start; the Customer's Name and Phone; What is the work?; the line's Description and Unit price), 5 from Home. The owner chose to prefill the line: on a new Invoice for a Job, the first line's Description starts as the Job's "What is the work?" text, kept or typed over. The count starts at Home, so the first Invoice takes 4: the Customer's Name and Phone, "What is the work?" and the Unit price. The smoke run enforces at most 4 from Home and reports the quick start's 2 apart.
