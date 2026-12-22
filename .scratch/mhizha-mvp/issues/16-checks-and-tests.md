# 16: Checks and tests

**What to build:** A linter, a package check and screen tests, so the fixes stay fixed. See the [spec](../spec.md), Checks.

- **R10-1:** `package.json` has no linter. Add ESLint with the Expo config, plus a `pnpm lint` script, run it in CI, and fix what it finds.
- **R10-2:** `ci.yml` doesn't check packages for known problems. Add a check. This sends the package list to npm, so **ask the Owner first**.
- **3P-8:** move three flagged packages in `pnpm-lock.yaml` to fixed versions. Finding them needs `pnpm audit`, which sends the package list to npm, so **ask the Owner first**. It has not been run yet.
- **2P-15:** there are no screen tests (90 test files, 37 screens). Add React Native Testing Library tests for the invoice steps and Payment screens: what is typed, what is shown, what is saved.

**Blocked by:** 01, 02, 03, 04, 05, 06, 07, 08, 09, 10, 11, 12, 13, 14, 15

**Branch:** build/mvp-16-checks-and-tests

**Status:** done

- [x] `pnpm lint` passes and runs in CI
- [x] CI checks packages (after the Owner agrees)
- [ ] The three packages are on fixed versions (after the Owner agrees to the audit)
- [x] Screen tests cover issuing an Invoice through the steps and recording a Payment

## Comments

- The Owner agreed on 2026-12-17 to run `pnpm audit` and to add the package check to CI (R10-2, 3P-8), and to add ESLint with `eslint-config-expo` and React Native Testing Library as dev dependencies, with RNTL made to work on vitest.
- Left unticked: `pnpm lint` and `pnpm audit` pass here and the new `checks` job in `ci.yml` runs both, but neither box is ticked until a CI run passes. The emulator jobs are unchanged.
- 3P-8, left unticked: the audit flagged cross-spawn 7.0.6, minimatch 10.2.6 and css-what 6.2.2. cross-spawn is now 7.1.2 in the lockfile, inside `@expo/spawn-async`'s `^7.0.6`. minimatch (from `@expo/fingerprint` `^10.2.6`) and css-what (from `react-native-svg` 15.16.0, which Expo SDK 58 pins, through css-select 5) are fixed only in a major version that SDK 58 does not use. Their five moderate advisories are listed in `pnpm-workspace.yaml` (`auditConfig.ignoreGhsas`), with the reason beside each. Take them out when Expo moves on.
- R10-1: ESLint is 9.39, the newest major that the Expo config's React and import plugins support. Its fixes: JSX text with quotes, `useCredit`/`useLots` (not hooks) renamed `takeCredit`/`takeLots`, today's date read once per screen (`useToday`), the update check's announcement moved after the text it reads, comma expressions, unused imports, duplicate imports. Three rules from the React Compiler are off (`react-hooks/refs`, `immutability`, `set-state-in-effect`): Mhizha is not built with the compiler, and the forms keep the latest value in a ref during render. Turn them on with the compiler. The import rules that TypeScript already covers are off for `.ts`/`.tsx`, which took the run from over 3 minutes to under 1.
- 2P-15: screen tests are `*.test.tsx` in a second vitest project (`screens`). React Native's own code only runs through Metro's Babel, so `src/fakes/` has stand-ins for react-native and the native modules the screens import. Each draws the element React Native draws, with the same name, so RNTL finds and presses things as it would on a phone. Testing Library is loaded with Node's `require`, so `src/fakes/setup.ts` gives it the same stand-in. `test-renderer` is added too, as RNTL 14 requires it.
- Outside scope: on the Payment form with an Invoice ticked and no amount typed, Check Payment shows "Tick the Invoices this Payment is for." under "Enter the amount received", although the Invoice is ticked.
- 2026-12-17: The Owner agreed to `pnpm audit`, the CI package check, ESLint and React Native Testing Library; `test-renderer` came with RNTL 14. The Payment form now shows only the amount problem when no amount is typed.
- 2026-12-17: CI run 50091249791 passed the `checks` job (`pnpm lint` and `pnpm audit`), so both boxes are ticked. The fixed-versions box stays unticked: cross-spawn is fixed, but minimatch and css-what can't move until Expo moves past SDK 58 (see above).
- 2026-12-22: Still waiting. Expo SDK 59 is out only as a pre-release (`expo@next` 59.0.6); the stable release is 58.1.4. The fixed-versions box stays unticked until SDK 59 is stable and Mhizha moves to it.
