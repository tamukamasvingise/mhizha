# 08: Documents list opens fast

**What to build:** The Documents list works out every status in one query, and CI times the busy screens. See the [spec](../spec.md), Home and Documents speed.

- **SPD-1:** `src/documents/list.ts` runs queries for each row. Work out the status of every Document in one query. The Documents tab with All lists once, not twice as the review said.
- **SPD-10:** add the indexes these queries, and later the assistant, need. Use a new upgrade step in `src/db/steps.ts`.
- **SPD-11:** `scripts/ci/launch-check.sh`: time opening Home, opening Documents and recording a Payment, against the large sample database (`pnpm sample-db`). Fail over a set limit, starting at twice today's time.

**Blocked by:** 01

**Branch:** build/mvp-08-documents-list-opens-fast

**Status:** open

- [ ] The list gives the same items and statuses as before; existing list tests pass unchanged
- [ ] The number of queries for the list doesn't grow with the number of Documents (tested)
- [ ] The new indexes come in a new upgrade step; old steps are unchanged
- [ ] CI prints the three times and fails over the limit
