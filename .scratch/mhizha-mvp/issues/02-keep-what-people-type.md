# 02: Keep what people type

**What to build:** Nothing the User types is lost to Back or the App lock. See the [spec](../spec.md), Keep what people type.

- **SPD-4:** `src/shell/Shell.tsx` unmounts the screen underneath when a new one opens. Keep the screen underneath mounted, so Back returns to it as it was, with the same typing and scroll.
- **3P-1:** `src/setup/screens/Start.tsx:25`: the `LockGate` sends the User back to Home and loses their typing. The lock must cover the app, not unmount it, and unlock returns to the same screen.
- **2P-2:** the forms in `src/people/screens/*Form.tsx`, and every other form with a Save, discard changes on Back with no warning. Ask "Discard your changes?" when something has changed, and say nothing when it hasn't.

**Blocked by:** none

**Branch:** build/mvp-02-keep-what-people-type

**Status:** open

- [ ] Open a form, type, open another screen, go Back: the typing is still there
- [ ] The lock after 60 seconds away, then unlocking, returns to the same screen with the typing kept
- [ ] Back on a changed form asks first; Back on an unchanged form doesn't
- [ ] The launch check and smoke run pass; tests cover the "changed" rule at the forms' interface
