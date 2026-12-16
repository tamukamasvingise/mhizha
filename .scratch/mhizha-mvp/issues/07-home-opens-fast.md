# 07: Home opens fast

**What to build:** Home and the tabs open at once and scroll smoothly with many records. See the [spec](../spec.md), Home and Documents speed.

- **SPD-2:** `src/documents/screens/Tabs.tsx`: Home redoes all its work on every visit. Keep its data between visits and reload only after a change to the records.
- **SPD-3:** `src/shell/Records.tsx`: run the open checks after the first screen shows, not before.
- **2P-3:** `src/shell/Shell.tsx:164`: one `ScrollView` is shared by all the tabs. Give each tab its own `FlatList`.
- **SPD-8:** `src/shell/Shell.tsx`: Settings loads the whole Price list to show its count. Count it instead.

**Blocked by:** 01, 02, 06

**Branch:** build/mvp-07-home-opens-fast

**Status:** open

- [ ] Going back to Home without a change runs no record queries
- [ ] The first screen shows before the open checks run
- [ ] Each tab is a virtualised list
- [ ] Settings counts the Price list
- [ ] Before and after times with the large sample database are in the ticket's notes; the launch check and smoke run pass
