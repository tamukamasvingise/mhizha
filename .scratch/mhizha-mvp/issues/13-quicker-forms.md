# 13: Quicker forms

**What to build:** Forms move field to field from the keyboard, show what to fix, and adding lines from the Price list is quick. See the [spec](../spec.md), Quicker forms.

- **FEEL-1:** `src/ui/fields.tsx`: give every form's keyboard Next and Done. Next goes to the next field, and Done on the last field saves.
- **FEEL-5:** `src/ui/forms.tsx`: on Save, scroll to and focus the first field with a problem.
- **FEEL-6:** `src/people/screens/CustomerForm.tsx` and the Site and Job forms: keep the focused field above the keyboard.
- **2P-13:** `src/ui/tokens.ts:82`: raise the touch-target token from 44 to 48, and check that the screens still fit at 720p.
- **FEEL-2:** `src/documents/screens/InvoiceSteps.tsx`: the Price list is already sorted by name. When adding lines, add search, and put the items used most in the last 90 days first.

**Blocked by:** 02, 04

**Branch:** build/mvp-13-quicker-forms

**Status:** open

- [ ] Every form can be filled from the keyboard alone, from the first field to Save
- [ ] Save with problems lands on the first one
- [ ] The focused field stays visible on the Customer, Site and Job forms
- [ ] The touch-target token is 48, and screenshots at 720p show no clipping
- [ ] Price list search and the most-used order are tested at the module that gives the list
