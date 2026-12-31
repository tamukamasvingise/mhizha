# 20: The Android 10 launch check really runs in dark

**What to build:** The launch check's dark pass on the Android 10 emulator runs on a phone that is really in dark mode, or stops with a clear reason, so the `emulator` job fails only when Mhizha is wrong. Found 2026-12-23: run 51330111608 (PR 33) failed "dark: page colour follows the phone (got 246 247 247)"; the log shows `(dark: Night mode: no)` just before, so every dark check ran on a light phone. The same job also failed once on PR 29 and passed when re-run.

- **Fault.** `set_night` in `scripts/ci/launch-check.sh` writes `ui_night_mode`, and when `cmd uimode` doesn't take it, reboots the emulator once. It never checks the mode again after the reboot, and only prints it.
- **Fix.** After the reboot, check the mode again. If it is still wrong, try once more; if it is still wrong after that, fail one check named for the cause (for example "dark: the phone switched to dark mode") and skip that mode's checks that depend on it, instead of a list of colour failures that look like Mhizha's fault.
- The light pass gets the same check.

**Blocked by:** none

**Branch:** 20-dark-mode-check-on-android-10

**Status:** done

- [x] After switching, the launch check confirms the phone's mode, retries once, and fails with a named reason if it still did not switch
- [x] Three runs in a row of the Android 10 emulator job pass with the dark checks on a dark phone (`Night mode: yes` in the log)
- [x] Typecheck, all tests, the launch check and smoke run pass

## Comments

- 2026-12-30: `set_night` now checks the phone's mode after every switch, restarts the emulator at most twice, and then passes or fails one check, "dark: the phone switched to dark mode" (the same for light). When it fails, the page colour check is marked SKIPPED; the other checks do not depend on the mode, so they still run. Two likely causes seen in the code, not confirmed on an emulator: the old system still answers "boot completed" just after `adb reboot`, so the script could go on before the restart (it now waits for a new boot ID), and a restart straight after writing the setting can lose it (it now waits 3 s first). Every new wait has a limit. Tested in `src/ci/launchCheckNight.test.ts` with a stand-in `adb`. The three emulator runs in GitHub Actions are still to do.
- 2026-12-30: After the code review: when the first boot ID could not be read, the old system could still count as restarted. `restart_phone` now reads it up to 10 times and, if it never can, does not restart the phone, so the named failure follows. `in_night`, `restart_phone`, `set_night` and `page_is` moved to `scripts/ci/adb-lib.sh`, which the test now sources. The emulator runs are still to do.
- 2026-12-31: Three Android 10 emulator jobs in a row passed on a dark phone (`Night mode: yes`): runs 52853016286, 52867469494 and 52875650993. Each needed one restart to switch. Run 52853016286 as a whole failed on the package check (ticket 21). An earlier run without this fix (52849438754) failed when Android itself crashed on the emulator (`DeadSystemException`); nothing here guards against that.
