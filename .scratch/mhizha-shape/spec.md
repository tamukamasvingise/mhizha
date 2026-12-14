# Putting the codebase in shape (after v1.0.0)

Status: ready-for-agent

## Problem

v1.0.0 works and every check passes, but a survey of main at 7b78f79 (158 source files, 26,500 lines; 83 test files, 9,600 lines) shows five ways the code costs more to change than it should:

1. **Screens hold logic that only the emulator can test.** Typed text is parsed, checked and turned into problems inside the screens: `parseUsd`/`parseQuantity`/`parsePercent` appear 22 times in five screens, and 28 places catch `InputError` or `SetupError` by hand (`useProblems` exists but few screens use it). The Invoice steps screen alone has 31 pieces of state. A mistake there shows up only in the 45-minute emulator run.
2. **Every feature module imports every other.** documents ↔ payments, documents ↔ corrections, opening ↔ payments and others import each other. What crosses is small: the print snapshot (`FrozenCopy`, `signerFor`), what a Payment was applied to (`appliedTo`), and Cancellation records. No layer can be understood or tested alone.
3. **`setup/store` is a drawer of unrelated things.** It has 48 exports used by 33 files: Business details, setup status, files, Document numbering, the start date and Period, App lock and five "asked or hidden" flags. Document numbering alone is used by nine modules that have nothing to do with setup.
4. **One idea, two shapes.** The Business's address is `{ line1, … }`, and a Customer's or Site's is `{ lines, … }`. The PDF and the Business form translate between them by hand.
5. **Small shallow spots.** The address and phone fields in `ui/` depend on `people`. `shell/navigation` has five page-opening functions that differ only in the screen name. The two input errors (`InputError` in people, `SetupError` in setup) do the same job.

## Solution

Deepen modules in place, without changing behaviour. Each ticket is one pull request into `build/shape`. Merging `build/shape` into main needs the full CI to pass on both emulators.

- Forms take what was typed and return problems. Screens show them. The rules move into modules that Vitest runs (tickets 05–07).
- One input error, one way for screens to show it (04).
- Document numbers become their own module. Setup's flags go behind one keyed interface (02, 03).
- One Address (01).
- No import cycles between feature modules, kept that way by a test (08).
- The small shallow spots go (09, 10).

## Rules for every ticket

- No change a User can see: same screens, same words, same records. The launch check and smoke run must pass unchanged, apart from new tests.
- No database upgrade step. Columns keep their names; mapping happens in the module that reads them.
- Test-first where a new interface appears. Tests go at the new interface, and tests made redundant by it are deleted (replace, don't layer).
- Use the GLOSSARY's words. Never name the reference user.

## Keep (looked at, no change)

- The More details modules (`customerMore`, `siteMore`, `openingMore`, `checkMore`): they already share `DetailGroup` and `summaryOf`.
- The real seams with two adapters each: the database (`expo`/`node`), backups (`expo`/`node`) and reminders.
- `shell/dbChecks.ts` (was `db/checks.ts`): it is the set of checks run on Node's SQLite and on the real expo-sqlite, so it imports every feature on purpose. Ticket 08 moved it to `shell` because importing every feature puts it above them in the cycle test's order.
- `core`: small and pure.
- `Shell.tsx`'s choice of full-screen page: six `place.screen === …` cases in a 514-line file. A table would move the same six lines without making anything deeper (decided 2026-12-14).

## Not yet specified

Nothing. The split of `documents/index.ts` is [ticket 11](issues/11-documents-split.md) (decided 2026-12-14).
