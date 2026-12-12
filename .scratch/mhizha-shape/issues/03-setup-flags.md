# 03: Setup's flags behind one interface

**What to build:** `setup/store` has a pair of one-line functions for each stored yes-or-no: `appLock`/`setAppLock`, `appLockAsked`/`markAppLockAsked`, `businessSetUp`/`markBusinessSetUp`, `setupCardHidden`/`hideSetupCard`, `openingQuestionAsked`/`markOpeningQuestionAsked`. Replace them with one keyed interface, such as `flag(db, name)` and `setFlag(db, name, on)`, where `name` is a union of the five. What is left in `setup/store` is Business details, setup status, files, and the start date and Period. See the [spec](../spec.md), point 3.

**Blocked by:** 02

**Branch:** build/shape-03-setup-flags

**Status:** ready-for-agent

- [x] One get and one set for all five flags; the ten functions are gone
- [x] Stored values are unchanged (same table and keys); an existing install keeps its answers
- [x] One test covers every flag through the new interface
