# 02: Document numbers as their own module

**What to build:** Move Document numbering out of `setup/store` into its own module: the four Document types and their names, starting numbers, the next number, formatting (`INV-0001`) and the first issued number. It gets a small interface over `db`, for example `numbers(db)` with `next(type)`, `printed(type, n)`, `firstIssued(type)`, `setStart(type, n)` and `counters()`. Nine modules use numbering today (documents, payments, corrections, reentry, review, backup, the setup screens and others); they import it from the new module. See the [spec](../spec.md), point 3.

**Blocked by:** none

**Branch:** build/shape-02-document-numbers

**Status:** ready-for-agent

- [ ] `setup/store` has no numbering left
- [ ] Tests for numbering sit at the new module's interface; any old ones they replace are deleted
- [ ] Numbers issued, restored and shown are unchanged (the existing documents, backup and restore tests pass)
