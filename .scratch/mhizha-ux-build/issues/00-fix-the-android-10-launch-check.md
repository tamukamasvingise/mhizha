# 00: Fix the Android 10 launch check

**What to build:** Find out why the launch check on the Android 10 (2 GB, 720p) emulator fails on PR #1 and fix it, so every later pull request is judged on a working check. Diagnose before changing anything; the cause may be the app, the APK or the check script. See the [spec](../../mhizha-ux/spec.md), Delivery.

**Blocked by:** none (first, before any other)

**Branch:** build/ux-00-android-10-launch-check

**Status:** ready-for-agent

- [ ] The cause is found and written in the pull request
- [ ] The launch check passes on Android 10 and Android 16 on the pull request
- [ ] Nothing in the app's behaviour changes beyond the fix
