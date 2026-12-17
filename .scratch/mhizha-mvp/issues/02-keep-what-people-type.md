# 02: Keep what people type

**What to build:** Nothing the User types is lost to Back or the App lock. See the [spec](../spec.md), Keep what people type.

- **SPD-4:** `src/shell/Shell.tsx` unmounts the screen underneath when a new one opens. Keep the screen underneath mounted, so Back returns to it as it was, with the same typing and scroll.
- **3P-1:** `src/setup/screens/Start.tsx:25`: the `LockGate` sends the User back to Home and loses their typing. The lock must cover the app, not unmount it, and unlock returns to the same screen.
- **2P-2:** the forms in `src/people/screens/*Form.tsx`, and every other form with a Save, discard changes on Back with no warning. Ask "Discard your changes?" when something has changed, and say nothing when it hasn't.

**Blocked by:** none

**Branch:** build/mvp-02-keep-what-people-type

**Status:** done

- [x] Open a form, type, open another screen, go Back: the typing is still there
- [x] The lock after 60 seconds away, then unlocking, returns to the same screen with the typing kept
- [x] Back on a changed form asks first; Back on an unchanged form doesn't
- [x] The launch check and smoke run pass; tests cover the "changed" rule at the forms' interface

## Comments

- Built: the shell keeps every screen Back returns to open underneath (`layers` in `src/navigation.ts`), hidden at zero opacity so scroll is kept; the App lock covers the app; `useAskBeforeLeaving` (`src/ui/leave.tsx`, rule in `src/ui/changed.ts`) asks "Discard your changes?" on the Customer, Site, Job, Settings page, Payment and Refund forms, from the back arrow and the phone's back button.
- Left unticked: the launch check and smoke run need the emulators (CI). The "changed" rule's tests are in `src/ui/changed.test.ts`; the box stays open until the emulator runs pass.
- Not covered here: forms inside sheets (a note, a Price list item, an Opening balance, an Invoice line) still close on Back without asking; the sheet's Close is their Back. The invoice steps save the Draft as they go, so they don't ask.
- Home's Review card is now read again each time Home comes back on top, since Home stays open under the screens opened from it.
- 2026-12-17: Forms in sheets now ask "Discard your changes?" on Close, ✕, the scrim and the phone's back once changed (`useAskBeforeClosing` in `src/ui/leave.tsx`): Price list item, note, Opening balance, Invoice line, New Job, Details lost, Amount on an Invoice and Apply Credit. A tapped reminder asks first too. Cancel, Write off and Mark Done sheets keep their typing while the screen is open, so they don't ask. The last box stays open for the emulator runs.
- CI run 50106625177 (commit 0013006): the launch check and smoke run pass on both emulators.
