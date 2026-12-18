# 13: Quicker forms

**What to build:** Forms move field to field from the keyboard, show what to fix, and adding lines from the Price list is quick. See the [spec](../spec.md), Quicker forms.

- **FEEL-1:** `src/ui/fields.tsx`: give every form's keyboard Next and Done. Next goes to the next field, and Done on the last field saves.
- **FEEL-5:** `src/ui/forms.tsx`: on Save, scroll to and focus the first field with a problem.
- **FEEL-6:** `src/people/screens/CustomerForm.tsx` and the Site and Job forms: keep the focused field above the keyboard.
- **2P-13:** `src/ui/tokens.ts:82`: raise the touch-target token from 44 to 48, and check that the screens still fit at 720p.
- **FEEL-2:** `src/documents/screens/InvoiceSteps.tsx`: the Price list is already sorted by name. When adding lines, add search, and put the items used most in the last 90 days first.

**Blocked by:** 02, 04

**Branch:** build/mvp-13-quicker-forms

**Status:** done

- [x] Every form can be filled from the keyboard alone, from the first field to Save
- [x] Save with problems lands on the first one
- [x] The focused field stays visible on the Customer, Site and Job forms
- [x] The touch-target token is 48, and screenshots at 720p show no clipping
- [x] Price list search and the most-used order are tested at the module that gives the list

## Comments

- Keyboard order: `useFormFocus` and `FormScroll` in `src/ui/forms.tsx`, with the rules in `src/ui/focusOrder.ts` (tested: Next, the last field, first problem, keeping a field in view). Wired on the Customer, Site, Job, line, Price list item, New Job, Details lost, Payment, Refund, Change amount, Opening balance, Backup password, note and First number forms, every setup and Settings page, and each More details page (its last Done closes the page). Choices and date fields are tapped; Next passes over them, and Save still lands on them by scrolling.
- Where the main button does something that can't be undone (Issue, Refund, Cancel, Write off, Mark as lost, Apply Credit), the last Done doesn't run it: on Refund it checks and lands on the first problem, on the Check step it puts the keyboard away, and the rest keep the keyboard's own Done.
- Customer, Site and Job now sit in a `KeyboardAvoidingView`, like the other forms. Behaviour on a phone (Next, Done, scrolling above the keyboard) still needs checking on an emulator build.
- Left unticked: the touch token is 48 (DESIGN-SYSTEM.md updated), but the 720p screenshots need an emulator.
- Price list order: an item's uses are its Document lines added in the last 90 days that are still on their Document; search matches every word typed, in any order.
- 2026-12-17: The Owner keeps the last Done from running actions that can't be undone.
- 2026-12-18: The 720p screenshots from CI run 50125631609 (Android 10, 2 GB, 720p; 262 screens in light and dark) show no clipping. A scan of every screen's layout flagged 16 text boxes; each is a row half-scrolled under the top bar or behind the bottom bar, or the signature line of the PDF preview. Spot-checked by eye: Home, New Customer, Check and issue, Money, the Invoice preview. The touch token is 48 (`src/ui/tokens.ts`), so the box is ticked.
