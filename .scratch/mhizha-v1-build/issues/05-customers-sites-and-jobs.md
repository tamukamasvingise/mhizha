# 05: Customers, Sites and Jobs

**What to build:** The User can add Customers with their Sites and Jobs, call or WhatsApp them from the Customer screen, and mark Jobs Done or Dropped. Spec section 5. See the [spec](../../mhizha-v1/spec.md).

**Blocked by:** 02 Database base

**Status:** resolved

- [x] Customer: person or organisation, phones, WhatsApp, email, structured address, tax number, notes, one or more Sites
- [x] Site with structured address and optional contact person; Job at one Site
- [x] Customer screen with Call and WhatsApp buttons, notes and a follow-up date (its reminder comes in Reminders)
- [x] Job Open, Done or Dropped by hand; Done asks for the date work finished, today by default, never later
- [x] Customers, Sites and Jobs with Issued Documents or Payments can only be archived
- [x] Optional import from the phone's contacts

## Comments

Code review fix round (branch `build/review-fixes`, review of build/v1 on 4 Dec 2026):

- Item 9 and 10: the Customers empty states say "the people and organisations you make Quotations and Invoices for" (was "quote or bill").

Resolved 2026-12-04: built and merged on `build/v1` (c45175a), with code review fixes from `build/review-fixes`. CI run 47301943649 passed: tests, APK, and the emulator and smoke checks on Android 10 and 16.
