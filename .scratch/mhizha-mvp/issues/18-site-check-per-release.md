# 18: Site check judges each release by its own checklist

**What to build:** Adding a line to the release checklist no longer turns every Site run on main red until the next release. Found after the 1.1.0 release PR (2026-12-19). Backlog.

- **Fault.** `.github/workflows/pages.yml` ("The latest published release, with its checklist ticked") runs `scripts/release.mjs check` on the latest published release's notes, and `uncheckedItems` in `src/release/render.ts` compares them with today's `releaseChecklist` in `src/release/checklist.ts`. When a PR adds a checklist line, the published release's notes don't have it, so every push to main fails Site ("Not ticked: Copies to a folder", run 50458541128) and the site is not deployed until a new release is published.
- **Fix.** Judge a published release by the checklist written into its own notes: the checklist section must be there, hold at least one box, and have every box ticked. The release workflow and the release check keep comparing a new release's notes with today's `releaseChecklist`, so a new line is still checked before that release is published.
- Update `docs/releasing.md` if it describes the Site check.

**Blocked by:** none

**Branch:** build/mvp-18-site-check-per-release

**Status:** backlog

- [ ] A published release whose notes have every box of their own checklist ticked passes the Site check, even when today's checklist has more lines (tested)
- [ ] Notes with an unticked box, or with no checklist, still fail the Site check (tested)
- [ ] A new release is still checked against today's checklist before it is published
- [ ] Typecheck and all tests pass

## Comments
