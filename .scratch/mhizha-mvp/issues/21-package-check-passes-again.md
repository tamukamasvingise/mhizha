# 21: The package check passes again

**What to build:** `pnpm audit` passes, so CI's required `checks` job lets pull requests through again. Found 2026-12-30: on main at fa8b0d7 it reports 30 known problems (13 high) published since the last full run on 2026-12-23.

- **node-forge 1.4.4** (29 of them), pulled in by `@expo/cli` and `@expo/code-signing-certificates` as `^1.4.0`. Fixed by 1.5.0 or later, inside that range: update the lockfile only, to a version pnpm's minimum release age allows. Where no allowed version fixes everything, say which problems are left.
- **minimatch** (1, moderate, fixed in 11.0.25). Find which package pulls in the affected copy and whether the fix can be reached without breaking it.
- Do not add to `auditConfig.ignoreGhsas`, to `minimumReleaseAgeExclude`, or lower the audit level: letting a known problem pass is the Owner's decision. If one can't be fixed, record its id, path and why under Comments, and leave its box open.

**Blocked by:** none

**Branch:** 21-package-check-passes-again

**Status:** done

- [x] node-forge is on a version with no known problem
- [x] `pnpm audit` passes with no new entry on the ignore list
- [x] Typecheck, lint, all tests, the launch check and smoke run pass

## Comments

- 2026-12-30: lockfile only. node-forge 1.4.4 is now 1.6.0 (1.7.0 is too new for pnpm's minimum release age). The affected minimatch was 11.0.13, a lint-only copy that `@typescript-eslint/typescript-estree` asks for as `^11.0.1`; it is now 11.0.31, with the two packages it needs: `@isaacs/nonrecursive-glob-match` 1.1.0 to 1.1.14, and its own brace-expansion 5.1.6. minimatch 10.2.6 (`@expo/fingerprint`) and its ignore list entries are unchanged. `pnpm audit` went from 30 problems to none beyond the ignore list.
- Left unticked: typecheck, lint and all tests pass here on Node 24, but the launch check and smoke run need CI's emulators and have not run on this change.
- 2026-12-31: CI run 52853016286 failed the package check on 5 new high problems in `ws` and `js-yaml`, published after the node-forge fix. Lockfile only, inside the ranges Expo and React Native ask for: ws 7.5.14 to 7.5.16 and 8.23.0 to 8.23.4, js-yaml 4.3.2 to 4.3.3. `pnpm audit` passes again with no new entry on the ignore list. Every new advisory against a build tool turns the required `checks` job red like this, whatever the pull request changes.
- 2026-12-31: CI runs 52867469494 and 52875650993 passed every job with these versions.
