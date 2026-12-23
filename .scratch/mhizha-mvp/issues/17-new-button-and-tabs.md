# 17: New button, tabs and fewer taps

**What to build:** The New button offers only what fits the tab it is on, the tabs stay readable at the largest text size, and the everyday flows take fewer taps. Found by the Owner on a phone with the test build of 052c36d (2026-12-19); fewer taps and motion added 2026-12-23 after the tabs research. Backlog: after the 1.1.0 release.

- **New button per tab** (Owner's decisions, 2026-12-19, revised 2026-12-23). Today `src/shell/Shell.tsx` shows the same sheet, `newChoices` in `src/shell/navigation.ts`, on every tab.
  - Home: the sheet with Quotation, Invoice, Payment and Customer, as today.
  - Customers: no sheet; New opens the new Customer form straight away.
  - Documents: keeps today's sheet. The Documents tab is going away (see the spec's Jobs and Finding things groups), so it gets no work of its own here.
  - Money: no New button, until Money has actions of its own. Any later menu there offers only what belongs to Money.
  - The New button's screen-reader label says what it offers on that tab. Bottom padding clear of the New button goes on Money.
- **Tabs at large text.** At the largest system text and display size, the tab icons stay at their size while "Customers" and "Documents" wrap onto two lines (ticket 15's `shrinkThenWrap`). Keep each tab name on one line by capping how far tab names grow (about 1.3 times), and make the tab icons a little larger. All other text keeps growing in full.
- **Fewer taps** (Owner's decision, 2026-12-23). The checks before issuing stay: Check Payment, the Issue confirm sheet, and a Price list tap that opens the line to check.
  - Record Payment from an Invoice (`DocumentScreen.tsx` passes only the Customer, so `PaymentScreen.tsx` ticks every open Invoice): tick only that Invoice and fill in what is left to pay on it. The User changes the amount only for a part payment. From the Customer screen, nothing changes.
  - Make an Invoice from an Accepted Quotation opens at the check step, with the lines already filled in (4 taps to 3).
  - New Quotation or Invoice from a Customer or a Job starts with that Customer, Site and Job filled in (about 9 taps to 7).
- **Motion.** Keep the native slide and fade of sheets and screens; no new animation library. Tap feedback within about 100 ms, sheets 200 to 300 ms. When the phone is set to reduce motion, skip the animations. No spinner for saving to the phone's own database.
- Update DESIGN-SYSTEM.md (the New button line, and a Motion line) to match.

**Blocked by:** none

**Branch:** build/mvp-17-new-button-and-tabs

**Status:** backlog

- [ ] On each tab, New offers what is listed above; Money has no New button (screen test)
- [ ] At the largest system text and display size, every tab name is on one line and nothing is cut off (screenshot)
- [ ] Record Payment from an Invoice ticks only that Invoice and fills in what is left to pay (tested)
- [ ] Make an Invoice opens at the check step; New from a Customer or Job starts filled in (tested)
- [ ] Animations are off when the phone is set to reduce motion
- [ ] DESIGN-SYSTEM.md describes the New button per tab and Motion
- [ ] Typecheck, all tests, the launch check and smoke run pass

## Comments

- 2026-12-23: Research on tabs, the word "Job", fewer taps and motion is summarised in the spec's Out of Scope groups (Jobs, Finding things, Quicker forms). Tap counts were worked out from the code, not counted on a phone.
