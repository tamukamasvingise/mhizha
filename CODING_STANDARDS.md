# Coding standards

<!-- project-type-rules:start (copied from Home; change it there) -->
## Project type: android-app

- **Everything works with no connection.** A feature that needs the internet says so on its screen, and the rest of the app works without it.
- **Records survive every update.** A database step that has been released is never edited; add a new one. A test upgrades the records of every released version.
- **Records are the user's.** They leave the phone only when the user shares them or has chosen where copies go. The app sends nothing anywhere else.
- **Ask for a permission only when a feature needs it**, at the moment the user starts that feature. The app still works when the user says no.
- **Keys stay out of the repo.** The release key lives in CI's protected secrets and the owner's own safe copies. A test build never uses it. Losing it means users can't update, so it is never replaced without the owner.
- **The owner releases.** CI builds and signs; the owner tries the build on a real phone and publishes it.
- **Made-up records only** in tests, samples and screenshots.
- **Accessible.** Follow the `ui-standards` skill; have screens reviewed with `review-ui`. Every control has a spoken name, text grows with the phone's setting, and light and dark both meet contrast.
- **Done means** `pnpm verify` (format check, lint, type check, unit tests) passes. CI runs it on every PR, with a secret scan, the built app on emulators, and a dependency audit when the lockfile changes.
<!-- project-type-rules:end -->

## This repo

- **One exception to growing text.** Tab names stop at 1.3 times their size, so each stays on one line. All other text grows in full.
What a reviewer judges and no tool checks. ESLint, TypeScript and the tests cover the rest; screens also follow `DESIGN-SYSTEM.md`, and names follow `GLOSSARY.md`.

- **One home for a repeated flow.** When a second screen needs the same steps (starting a Draft, opening it at a step, starting a Payment), both call one function. Data rules live in the feature's own module (`src/documents`, `src/payments`), where a screen leads is in `src/navigation.ts`, and screens only call them.
- **A new design rule covers the old screens too.** The change that adds a rule to `DESIGN-SYSTEM.md` or a shared part applies it everywhere the rule fits, or its ticket lists the screens left out and why.
- **Test through what the User or caller touches.** A screen test presses what is on the screen and checks what shows or is saved. A CI script is tested by running it against a stand-in `adb`.
- **A check says what failed.** When the cause is known (the emulator, the network, a missing key), its message names that cause once, and it is never reported as a pass.
