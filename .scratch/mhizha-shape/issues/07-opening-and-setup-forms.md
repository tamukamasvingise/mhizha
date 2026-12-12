# 07: The Opening balance and setup form rules out of the screens

**What to build:** As 05, for `opening/screens/OpeningParts.tsx` (557 lines: the amount, the earlier invoice's number and date, sales before the start) and `setup/forms.tsx` (669 lines). Rules already in `setup/finishing.ts` and `opening/index.ts` stay where they are; only what the screens do themselves moves. See the [spec](../spec.md), point 1.

**Blocked by:** 05

**Branch:** build/shape-07-opening-and-setup-forms

**Status:** ready-for-agent

- [ ] Neither screen parses money or dates itself
- [ ] Every rule has a Vitest test at the new interface
- [ ] The launch check and smoke run pass unchanged
