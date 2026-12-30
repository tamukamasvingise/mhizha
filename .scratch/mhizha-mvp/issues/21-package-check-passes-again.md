# 21: The package check passes again

**What to build:** `pnpm audit` passes, so CI's required `checks` job lets pull requests through again. Found 2026-12-30: on main at fa8b0d7 it reports 30 known problems (13 high) published since the last full run on 2026-12-23.

- **node-forge 1.4.4** (29 of them), pulled in by `@expo/cli` and `@expo/code-signing-certificates` as `^1.4.0`. Fixed by 1.5.0 or later, inside that range: update the lockfile only, to a version pnpm's minimum release age allows. Where no allowed version fixes everything, say which problems are left.
- **minimatch** (1, moderate, fixed in 11.0.25). Find which package pulls in the affected copy and whether the fix can be reached without breaking it.
- Do not add to `auditConfig.ignoreGhsas`, to `minimumReleaseAgeExclude`, or lower the audit level: letting a known problem pass is the Owner's decision. If one can't be fixed, record its id, path and why under Comments, and leave its box open.

**Blocked by:** none

**Branch:** 21-package-check-passes-again

**Status:** in progress

- [ ] node-forge is on a version with no known problem
- [ ] `pnpm audit` passes with no new entry on the ignore list
- [ ] Typecheck, lint, all tests, the launch check and smoke run pass

## Comments
