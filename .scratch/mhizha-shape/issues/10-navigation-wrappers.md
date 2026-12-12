# 10: Navigation without the one-line wrappers

**What to build:** `shell/navigation.ts` has ten `openX(from)` functions (`openSettings`, `openPriceList`, `openPaymentMethods`, `openHelp`, `openBackup`, `openRestore`, `openReport`, and others) that each wrap `open(from, { screen: … })`. Delete those that add nothing, and keep those that do more than wrap (such as `leaveDraft`). Callers use `open`. Keep `navigation.test.ts` testing `open`, `replace` and `back`. See the [spec](../spec.md), point 5.

**Blocked by:** none

**Branch:** build/shape-10-navigation-wrappers

**Status:** ready-for-agent

- [ ] Every remaining export of `navigation.ts` does more than call `open`
- [ ] Back and the phone's Back behave as before (navigation tests and the launch check pass)
