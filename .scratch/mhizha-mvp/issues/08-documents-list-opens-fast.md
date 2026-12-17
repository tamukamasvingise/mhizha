# 08: Documents list opens fast

**What to build:** The Documents list works out every status in one query, and CI times the busy screens. See the [spec](../spec.md), Home and Documents speed.

- **SPD-1:** `src/documents/list.ts` runs queries for each row. Work out the status of every Document in one query. The Documents tab with All lists once, not twice as the review said.
- **SPD-10:** add the indexes these queries, and later the assistant, need. Use a new upgrade step in `src/db/steps.ts`.
- **SPD-11:** `scripts/ci/launch-check.sh`: time opening Home, opening Documents and recording a Payment, against the large sample database (`pnpm sample-db`). Fail over a set limit, starting at twice today's time.

**Blocked by:** 01

**Branch:** build/mvp-08-documents-list-opens-fast

**Status:** open

- [x] The list gives the same items and statuses as before; existing list tests pass unchanged
- [x] The number of queries for the list doesn't grow with the number of Documents (tested)
- [x] The new indexes come in a new upgrade step; old steps are unchanged
- [ ] CI prints the three times and fails over the limit

## Comments

- CI box unticked: the speed step in `scripts/ci/launch-check.sh` (link `mhizha-test://self-test/speed`) is written and its parts tested on Node, but only an emulator run proves it. The app makes the large sample (`src/speed/largeRecords.ts`, 200 Customers, about 1,960 Documents) in its own file, then times the reading and saving each screen does, not the drawing. On Node that fill takes about 50 s; on the emulator it may take a few minutes (the step waits up to 15).
- Owner: the limits in `src/speed/timings.ts` (Home 20 s, Documents 8 s, Payment 2 s) are estimates. Today's emulator times are unknown, so after the first CI run, set each to twice its CI time.
- Node, large sample, before → after: the Documents list 1.2 s → 0.3–0.4 s; Home 3.4 s → 1.7 s; a Payment about 0.08 s.
- `pnpm sample-db --large <file>` makes the large sample and prints the three times on this computer.
- Outside scope: Home's `needsYou` takes about 1.5 s on the large sample. It reads each overdue Invoice and waiting Quotation one by one (`docs.issued`, `appliedTo`). HomeTab also lists every Document twice to check for none. Both are for ticket 07. Every money save reads the whole journal (`journal_line ORDER BY rowid`), which is ticket 09's SPD-5. Making the large sample in one transaction cuts it from minutes to about 50 s.
