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

**Branch:** 17-new-button-and-tabs

**Status:** in review

- [x] On each tab, New offers what is listed above; Money has no New button (screen test)
- [ ] At the largest system text and display size, every tab name is on one line and nothing is cut off (screenshot)
- [x] Record Payment from an Invoice ticks only that Invoice and fills in what is left to pay (tested)
- [x] Make an Invoice opens at the check step; New from a Customer or Job starts filled in (tested)
- [ ] Animations are off when the phone is set to reduce motion
- [x] DESIGN-SYSTEM.md describes the New button per tab and Motion
- [x] Typecheck, all tests, the launch check and smoke run pass

## Comments

- 2026-12-23: Research on tabs, the word "Job", fewer taps and motion is summarised in the spec's Out of Scope groups (Jobs, Finding things, Quicker forms). Tap counts were worked out from the code, not counted on a phone.
- 2026-12-30: Built on the branch; typecheck, lint and all tests pass. Not run on an emulator or phone yet, so these stay open: the largest text size screenshot, reduce motion on a real phone (a screen test shows sheets open with no animation), and the launch check and smoke run, whose steps were updated for the new flows.
  - From a Customer, one open Job is chosen and the lines open, with the Job step behind them; with several open Jobs the User picks one. The Customer and Job screens had only New Invoice, so New Quotation was added beside it.
  - Home's Record Payment on an overdue Invoice and the Review's "Payment received" also start on that one Invoice, as Home's row does the same as the record's own screen.
  - Pressing the primary button, the New button or a tab showed nothing before; each now changes colour at once (new token `primaryPressed`).
  - Help says to tap New on Home, as New no longer offers the same on every tab.
- 2026-12-30: After the code review:
  - The amount filled in from an Invoice now follows what is ticked until the User types one. Before, ticking an older Invoice moved the money to it. An amount changed on one item, and a ticked Deposit, count too. A typed amount is never changed.
  - The lines step names its Customer and Job, as the Job step may have been skipped.
  - `Tappable` fades to 60% while pressed unless it has its own pressed style, so links, choices, switches and the toast's action show a tap too.
  - Tab names shrink to 80% at most, as titles do (it was 70%).
  - One place each for starting a Draft (`startDraft`), opening it with its earlier steps behind (`openDraftAt`), what a Payment starts on (`startsOn`) and what New offers (`newChoices`).
  - The launch check now ends on Home at the largest text and display size and fails when a tab name is missing, off the screen or on two lines (`home-largest` screenshot). Its judging is tested on sample screens; it has not run on an emulator yet, so that box stays open. A name cut short with "..." can only be seen in the screenshot.
  - Typecheck, lint and all tests pass; the launch check and smoke run are still to run.
- 2026-12-31: CI runs 52867469494 and 52875650993 (commit 51588b8) passed every job. The launch check found all four tab names on one line at the largest text and display size on Android 10 (text 1.3 times) and 16 (2 times). Two boxes stay open for the Owner: look at `home-largest` in the run's launch-check artifacts, as a name cut short with "..." can't be seen by the check; and try reduce motion on a phone.
- 2026-12-31: The Owner decided: the added New Quotation buttons and the pressed fade stay; New Quotation also stays on Done and Dropped Jobs and for archived Customers; and a new Draft left with nothing in it but its Customer and Job is deleted when its last step closes (a marker is kept, as for any deleted Draft). A Draft with a line, a detail or terms stays, and so does a Revision, an Invoice from a Quotation, a replacement and one entered again. One already empty from before, or left empty when the phone closes the app, stays until it is opened and left.
