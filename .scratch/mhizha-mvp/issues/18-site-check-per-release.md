# 18: Site check judges each release by its own checklist

**What to build:** Adding a line to the release checklist no longer turns every Site run on main red until the next release. Found after the 1.1.0 release PR (2026-12-19). Backlog.

- **Fault.** `.github/workflows/pages.yml` ("The latest published release, with its checklist ticked") runs `scripts/release.mjs check` on the latest published release's notes, and `uncheckedItems` in `src/release/render.ts` compares them with today's `releaseChecklist` in `src/release/checklist.ts`. When a PR adds a checklist line, the published release's notes don't have it, so every push to main fails Site ("Not ticked: Copies to a folder", run 50458541128) and the site is not deployed until a new release is published.
- **Fix.** Judge a published release by the checklist written into its own notes: the checklist section must be there, hold at least one box, and have every box ticked. The release workflow and the release check keep comparing a new release's notes with today's `releaseChecklist`, so a new line is still checked before that release is published.
- Update `docs/releasing.md` if it describes the Site check.

**Blocked by:** none

**Branch:** build/mvp-18-site-check-per-release

**Status:** done

- [x] A published release whose notes have every box of their own checklist ticked passes the Site check, even when today's checklist has more lines (tested)
- [x] Notes with an unticked box, or with no checklist, still fail the Site check (tested)
- [x] A new release is still checked against today's checklist before it is published
- [x] Typecheck and all tests pass

## Comments

- 2026-12-23: Site now runs `scripts/release.mjs published` on the latest release's notes: `uncheckedOwnItems` in `src/release/render.ts` fails when the notes' own checklist is missing, has no boxes or has an unticked box, and ignores lines added to today's `releaseChecklist` since. `check` and the release workflow's notes still use today's checklist, so a new release's draft carries every current line. Tests in `src/release/scripts.test.ts`; `docs/releasing.md` step 5 updated. Typecheck and all tests pass.
