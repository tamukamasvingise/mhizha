# 04: One input error, one way to show it

**What to build:** `InputError` (people) and `SetupError` (setup) do the same job: a save refused, with a problem per field. Make one `InputError` with its `problems` map in `core`, and delete `SetupError` and `throwFirstProblem` if nothing else needs them. Move `useProblems` from `people/screens/common` to `ui`, and use it in place of the 28 hand-written `catch (e) { if (!(e instanceof …)) throw e; … }` blocks across the screens. Every refused save then announces "Not saved. …" to the screen reader the same way. See the [spec](../spec.md), points 1 and 5.

**Blocked by:** none

**Branch:** build/shape-04-one-input-error

**Status:** ready-for-agent

- [ ] One input error class, in `core`
- [ ] No screen catches it by hand; each uses `useProblems` (or the form module from 05–07)
- [ ] The words each screen shows for each problem are unchanged
