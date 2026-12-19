# 17: New button and tabs

**What to build:** The New button offers only what fits the tab it is on, and the tabs stay readable at the largest text size. Found by the Owner on a phone with the test build of 052c36d (2026-12-19). Backlog: after the 1.1.0 release.

- **New button per tab** (Owner's decisions, 2026-12-19). Today `src/shell/Shell.tsx` shows the same sheet, `newChoices` in `src/shell/navigation.ts`, on every tab.
  - Home: the sheet with Quotation, Invoice, Payment and Customer, as today.
  - Customers: no sheet; New opens the new Customer form straight away.
  - Documents: the sheet with Quotation and Invoice only. Receipts and Refunds come from Payments.
  - Money: no New button, until Money has actions of its own. Any later menu there offers only what belongs to Money.
  - The New button's screen-reader label says what it offers on that tab. Bottom padding clear of the New button goes on Money.
- **Tabs at large text.** At the largest system text and display size, the tab icons stay at their size while "Customers" and "Documents" wrap onto two lines (ticket 15's `shrinkThenWrap`). Keep each tab name on one line by capping how far tab names grow (about 1.3 times), and make the tab icons a little larger. All other text keeps growing in full.
- Update DESIGN-SYSTEM.md (the New button line) to match.

**Blocked by:** none

**Branch:** build/mvp-17-new-button-and-tabs

**Status:** backlog

- [ ] On each tab, New offers what is listed above; Money has no New button (screen test)
- [ ] At the largest system text and display size, every tab name is on one line and nothing is cut off (screenshot)
- [ ] DESIGN-SYSTEM.md describes the New button per tab
- [ ] Typecheck, all tests, the launch check and smoke run pass

## Comments
