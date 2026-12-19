# 15: Feel and polish

**What to build:** Text fits at large sizes, the copy reads naturally, and the dead code goes. See the [spec](../spec.md), Feel and polish.

- **R2-2:** `src/shell/Shell.tsx:237`: tab names and screen titles are cut off at large text. Let them shrink to a minimum, then wrap.
- **R8-2:** capitals on everyday words mid-sentence. Go through the app's copy. GLOSSARY terms keep a capital only where they name the defined thing, and everyday uses lose it. Update GLOSSARY.md's note on capitals to match.
- **SPD-9:** `src/navigation.ts`: remove the dead later-test-build branch in the New sheet.

**Blocked by:** 02, 07

**Branch:** build/mvp-15-feel-and-polish

**Status:** done

- [ ] At the largest system text size, no tab name or title is cut off (screenshot)
- [x] The copy change has a list of the words changed, in the notes
- [x] The dead branch is gone; typecheck, all tests, the launch check and smoke run pass

## Notes

Words changed (R8-2), each an everyday use that lost its capital; GLOSSARY terms naming the defined thing and button names ("tap Issue", "Mark Accepted") keep theirs:

- Total → total: "The total must be above zero", "The total, US$…, is more than ten times…", "can't be more than the total", "This total is more than ten times…", hint "half the total", Help "up to the Invoice total".
- Subtotal → subtotal: "can't be more than the subtotal", hint "Never more than the subtotal", Help "from its subtotal", the "Quotation subtotal" and "Invoice subtotal" field names.
- Accepted → accepted (describing a Quotation, not the status being marked): "is not accepted now", "is already accepted", "is not accepted", "is not accepted, so it can take no Deposit", "this Customer's accepted Quotations", "Or from an accepted Quotation", "Deposits on accepted Quotations", "An accepted Quotation for this work…", "can still be accepted later", Help "on an accepted Quotation" and "once it is accepted".
- Issue/Issued → issue/issued as verbs: Help "Until you issue it", "Quotations have been issued, so their numbers…", "Locked: … have been issued".
- Restore → restore as a verb: Help "install the new build and restore your Backup".

`src/copy/words.test.ts` ("Capitals") now fails on these slips. GLOSSARY.md has a note on capitals; DESIGN-SYSTEM.md's tone rule points to it.

R2-2: top bar titles and tab names use `shrinkThenWrap` (`src/ui/parts.tsx`): they shrink to 80% of their size, then wrap to a second line.

SPD-9: the dead branch was in the New sheet in `src/shell/Shell.tsx` (`newChoices` in `src/navigation.ts` only lists the four built choices), so it was removed there.

## Comments

- The large-text screenshot needs an emulator at the largest system text size; left for the Owner's emulator run.
- The launch check and smoke run need the emulators/CI; typecheck and all tests pass here, so the last box stays unticked until CI runs them.
- CI run 50106625177 (commit 0013006): typecheck, all tests, the launch check and smoke run pass. The largest-text box stays open: the launch check does not change the system text size, so it needs a screenshot by hand.
- 2026-12-19: The Owner checked the test build of 052c36d at the largest text and display size. Titles and screen text are fine, but the tabs are not: the icons stay small while "Customers" and "Documents" wrap onto two lines inside their tab. The box stays open; the fix is in [17: New button and tabs](17-new-button-and-tabs.md), after the 1.1.0 release.
