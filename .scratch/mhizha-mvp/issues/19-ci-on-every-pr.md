# 19: CI reports on every pull request

**What to build:** Every pull request gets its required checks (`test`, `checks`, `apk`), even one that changes only planning notes or Markdown, so the Owner can take the admin bypass off the `protect main` ruleset. Found 2026-12-23: PR 30 changed only notes, so CI never ran, its required checks waited for ever, and it could merge only through the admin bypass. While the bypass is on, a pull request with failing checks can be merged the same way.

- **Fault.** `ci.yml` skips the whole workflow with `paths-ignore` (`.scratch/**`, `**/*.md`). A required check from a workflow that never starts stays "Expected" and blocks the merge.
- **Fix.** No `paths-ignore`. A small first job, `changes`, lists the files a pull request (or a push to main) changes. When every one is under `.scratch/` or ends in `.md`, `test`, `checks` and `apk` are skipped; GitHub counts a skipped job as passed, and the emulator and smoke jobs are skipped with `apk`. Anything else, a manual run, a release, or a `changes` job that fails runs everything.
- A run with skipped smoke jobs is never reused by a release (release.yml already needs its smoke jobs to have passed).
- **After it merges (Owner, on GitHub):** Settings > Rules > `protect main` > remove "Repository admin" from the bypass list.

**Blocked by:** none

**Branch:** 19-ci-on-every-pr

**Status:** done

- [x] `ci.yml` has no `paths-ignore`, and `test`, `checks` and `apk` are skipped only for notes and Markdown (tested)
- [x] A pull request that changes only a `.md` file shows `test`, `checks` and `apk` passed, within minutes
- [x] This pull request (it changes `ci.yml`) runs everything and passes
- [x] The Owner has removed the admin bypass

## Comments

- 2026-12-23: Done. PR 33 (replacing #31) merged; its run passed every job. PR 34 changes only a ticket file: `changes` passed in 4 s and `test`, `checks`, `apk`, emulator and smoke were skipped, so it was mergeable within minutes. The Owner removed "Repository admin" from the `protect main` bypass list the same day.
