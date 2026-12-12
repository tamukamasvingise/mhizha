# 09: `ui` without `people`

**What to build:** `ui/AddressFields.tsx` and `ui/PhoneList.tsx` import from `people`, so the shared UI depends on a feature. Either move the two components to `people/screens` (setup's forms would import them from there), or move `Address` and `Phone` with their pure helpers down to `core`, whichever leaves fewer imports across modules. `ui` then imports only `core`, `dates`, `brand` and itself. See the [spec](../spec.md), point 5.

**Blocked by:** 01, 08

**Branch:** build/shape-09-ui-without-people

**Status:** ready-for-agent

- [x] Nothing under `src/ui/` imports from `src/people/`
- [x] The cycle test from 08 still passes
