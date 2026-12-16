# 15: Feel and polish

**What to build:** Text fits at large sizes, the copy reads naturally, and the dead code goes. See the [spec](../spec.md), Feel and polish.

- **R2-2:** `src/shell/Shell.tsx:237`: tab names and screen titles are cut off at large text. Let them shrink to a minimum, then wrap.
- **R8-2:** capitals on everyday words mid-sentence. Go through the app's copy. GLOSSARY terms keep a capital only where they name the defined thing, and everyday uses lose it. Update GLOSSARY.md's note on capitals to match.
- **SPD-9:** `src/navigation.ts`: remove the dead later-test-build branch in the New sheet.

**Blocked by:** 02, 07

**Branch:** build/mvp-15-feel-and-polish

**Status:** open

- [ ] At the largest system text size, no tab name or title is cut off (screenshot)
- [ ] The copy change has a list of the words changed, in the notes
- [ ] The dead branch is gone; typecheck, all tests, the launch check and smoke run pass
