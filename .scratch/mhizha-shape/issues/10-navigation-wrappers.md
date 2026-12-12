# 10: One way to open a full-screen page

**What to build:** `shell/navigation.ts` has five functions that differ only in the screen name: `openSettings`, `openPriceList`, `openPaymentMethods`, `openHelp` and `openRestore`. Each returns `{ tab: from.tab, screen: X }`. Replace them with one `openPage(from, page)`, where `page` is a union of the full-screen pages. `openBackup` and `openReport` remember where they were opened from, so they stay as they are or become cases inside `openPage`. Sub screens keep `open`, `replace` and `leaveDraft`. See the [spec](../spec.md), point 5.

**Blocked by:** none

**Branch:** build/shape-10-navigation-wrappers

**Status:** ready-for-agent

- [ ] One function opens every full-screen page that needs nothing remembered
- [ ] Back and the phone's Back behave as before (navigation tests and the launch check pass)
