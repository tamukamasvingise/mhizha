# 07: Home opens fast

**What to build:** Home and the tabs open at once and scroll smoothly with many records. See the [spec](../spec.md), Home and Documents speed.

- **SPD-2:** `src/documents/screens/Tabs.tsx`: Home redoes all its work on every visit. Keep its data between visits and reload only after a change to the records.
- **SPD-3:** `src/shell/Records.tsx`: run the open checks after the first screen shows, not before.
- **2P-3:** `src/shell/Shell.tsx:164`: one `ScrollView` is shared by all the tabs. Give each tab its own `FlatList`.
- **SPD-8:** `src/shell/Shell.tsx`: Settings loads the whole Price list to show its count. Count it instead.

**Blocked by:** 01, 02, 06

**Branch:** build/mvp-07-home-opens-fast

**Status:** done

- [x] Going back to Home without a change runs no record queries
- [x] The first screen shows before the open checks run
- [x] Each tab is a virtualised list
- [x] Settings counts the Price list
- [x] Before and after times with the large sample database are in the ticket's notes; the launch check and smoke run pass

## Notes

Times on Node (this machine), with ticket 08's large sample (200 Customers, 1,957 Documents), measured before 08 was merged; the reading only, not the drawing:

- Opening Home, before: 15.6 s on every visit.
- Opening Home, after: 10.0 s on the first visit or after a change; 0.0 ms going back with no change.
- Settings' Price list count (40 items): 1.1 ms before, 0.1 ms after.

Most of the first-visit time is the Documents list working out each row's status, which ticket 08 changes. Home used to list the Documents twice; it now lists them once.

## Comments

- How it works: `Db.changeMark()` moves on with every save (not the error log). `homeView` in `src/home` keeps Home's reads, the Review sweep included, until the mark or the day moves on. The update banner and the Finish setting up card now take what Home read.
- The open checks now run just after the first frame (`Records.tsx`); the failed-check banner appears when they finish. There are no screen tests yet (ticket 16), so this, and the tab lists, need the launch check.
- Left unticked: the launch check and smoke run need the emulator in CI.
- The Documents tab also lists its Documents in a `FlatList` now, using ticket 08's `filterItems` (merged).
- Outside this ticket: on ticket 08's large sample, `needsYou` alone takes about 1.5 s on a first visit, since it reads each overdue Invoice's and Quotation's dates and amounts one by one (`docs.issued`, `appliedTo`, `writtenOff` per row). Going back to Home no longer runs it; making the first visit quicker needs those reads joined into the list query, a later ticket.
- CI run 50106625177 (commit 0013006), emulator, large sample, after this ticket and 08: opening Home 2,383 ms on Android 10 (2 GB) and 589 ms on Android 16, against 15.6 s on Node before. The launch check and smoke run pass on both.
