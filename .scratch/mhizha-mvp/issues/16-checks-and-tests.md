# 16: Checks and tests

**What to build:** A linter, a package check and screen tests, so the fixes stay fixed. See the [spec](../spec.md), Checks.

- **R10-1:** `package.json` has no linter. Add ESLint with the Expo config, plus a `pnpm lint` script, run it in CI, and fix what it finds.
- **R10-2:** `ci.yml` doesn't check packages for known problems. Add a check. This sends the package list to npm, so **ask the Owner first**.
- **3P-8:** move three flagged packages in `pnpm-lock.yaml` to fixed versions. Finding them needs `pnpm audit`, which sends the package list to npm, so **ask the Owner first**. It has not been run yet.
- **2P-15:** there are no screen tests (90 test files, 37 screens). Add React Native Testing Library tests for the invoice steps and Payment screens: what is typed, what is shown, what is saved.

**Blocked by:** 01, 02, 03, 04, 05, 06, 07, 08, 09, 10, 11, 12, 13, 14, 15

**Branch:** build/mvp-16-checks-and-tests

**Status:** open

- [ ] `pnpm lint` passes and runs in CI
- [ ] CI checks packages (after the Owner agrees)
- [ ] The three packages are on fixed versions (after the Owner agrees to the audit)
- [ ] Screen tests cover issuing an Invoice through the steps and recording a Payment
