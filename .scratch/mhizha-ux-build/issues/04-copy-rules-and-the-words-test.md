# 04: Copy rules and the words test

**What to build:** A "Words" section in DESIGN-SYSTEM.md with the copy rules, and a test that fails when a lead runs over 12 words or a hint over 8, with an allow-list for loss warnings (Issue confirm lines included). The allow-list starts with today's long lines so the test passes; ticket 10 empties it down to the real loss warnings. See the [spec](../../mhizha-ux/spec.md), Words and Help.

**Blocked by:** 00

**Branch:** build/ux-04-copy-rules-and-the-words-test

**Status:** in review

- [x] Words section in DESIGN-SYSTEM.md: tone, leads, hints, hints with numbers, messages, loss warnings, How this works
- [x] The test reads leads and hints from screens and Help
- [x] Allow-list for loss warnings, plus a marked list of lines still to shorten in ticket 10
- [x] The test fails on a new long lead (shown in the pull request)
