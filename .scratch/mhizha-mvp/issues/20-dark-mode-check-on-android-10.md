# 20: The Android 10 launch check really runs in dark

**What to build:** The launch check's dark pass on the Android 10 emulator runs on a phone that is really in dark mode, or stops with a clear reason, so the `emulator` job fails only when Mhizha is wrong. Found 2026-12-23: run 51330111608 (PR 33) failed "dark: page colour follows the phone (got 246 247 247)"; the log shows `(dark: Night mode: no)` just before, so every dark check ran on a light phone. The same job also failed once on PR 29 and passed when re-run.

- **Fault.** `set_night` in `scripts/ci/launch-check.sh` writes `ui_night_mode`, and when `cmd uimode` doesn't take it, reboots the emulator once. It never checks the mode again after the reboot, and only prints it.
- **Fix.** After the reboot, check the mode again. If it is still wrong, try once more; if it is still wrong after that, fail one check named for the cause (for example "dark: the phone switched to dark mode") and skip that mode's checks that depend on it, instead of a list of colour failures that look like Mhizha's fault.
- The light pass gets the same check.

**Blocked by:** none

**Branch:** 20-dark-mode-check-on-android-10

**Status:** in progress

- [ ] After switching, the launch check confirms the phone's mode, retries once, and fails with a named reason if it still did not switch
- [ ] Three runs in a row of the Android 10 emulator job pass with the dark checks on a dark phone (`Night mode: yes` in the log)
- [ ] Typecheck, all tests, the launch check and smoke run pass

## Comments
