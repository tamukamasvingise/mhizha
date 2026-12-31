# Coding standards

What a reviewer judges and no tool checks. ESLint, TypeScript and the tests cover the rest; screens also follow `DESIGN-SYSTEM.md`, and names follow `GLOSSARY.md`.

- **One home for a repeated flow.** When a second screen needs the same steps (starting a Draft, opening it at a step, starting a Payment), both call one function. Data rules live in the feature's own module (`src/documents`, `src/payments`), where a screen leads is in `src/navigation.ts`, and screens only call them.
- **A new design rule covers the old screens too.** The change that adds a rule to `DESIGN-SYSTEM.md` or a shared part applies it everywhere the rule fits, or its ticket lists the screens left out and why.
- **Test through what the User or caller touches.** A screen test presses what is on the screen and checks what shows or is saved. A CI script is tested by running it against a stand-in `adb`.
- **A check says what failed.** When the cause is known (the emulator, the network, a missing key), its message names that cause once, and it is never reported as a pass.
