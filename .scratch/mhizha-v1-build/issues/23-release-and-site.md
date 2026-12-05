# 23: Release and site

**What to build:** A `v*` tag produces a signed `mhizha.apk` on GitHub Releases, and the GitHub Pages site lets anyone download and install it. Spec sections 2 and 14. See the [spec](../../mhizha-v1/spec.md).

**Blocked by:** 18 Restore, 22 Help and update check

**Status:** resolved

- [ ] Only a `v*` tag on main signs with the release key, in a GitHub environment needing the owner's approval, and only when every-push tests and both emulator runs passed on that commit
- [ ] Package `io.github.tamukamasvingise.mhizha`; one APK with arm64-v8a and armeabi-v7a; version code rises every build
- [ ] Release attaches `mhizha.apk` and its checksum; notes include the ticked S22 checklist (app lock, Backup through Share, reminders, install over the previous version)
- [x] Each release saves a sample database of invented records; every push upgrades each saved database
- [x] Pages site: Download Mhizha button to the latest-release URL with the checksum, install guide shown first (Auto Blocker off, install, open once, back on), tutorials, version file, what to do if the key ever changes
- [x] The release key never enters the repo

## Comments

Built on `build/23-release-and-site` (agent, 2026-12-04). `release.yml` (tag on main, matches package.json, notes and saved sample; then the whole of `ci.yml` via `workflow_call`; then the `release` environment signs a `MHIZHA_RELEASE=1` build with arm64-v8a and armeabi-v7a, checks package, version, ABIs, key and version code against the last release, and makes a **draft** release with `mhizha.apk`, `mhizha.apk.sha256` and notes holding the S22 checklist unticked). The owner ticks it on the phone and publishes; `pages.yml` then builds the site from the app's Help text and tokens (`scripts/site.mjs`) and refuses to move it while a checklist box is unticked. Samples: `pnpm sample-db` saves `src/release/samples/mhizha-<version>.db`; every push upgrades each saved one and checks no record is lost and every check on open passes. Settings shows what changed (`src/release/changes.ts`). Owner steps in `docs/releasing.md`. The first three boxes are left unticked: they are proven only by a real tag run in GitHub Actions, which needs the owner's environment, secrets and Pages settings.

Code review fix round (branch `build/review-fixes`, review of build/v1 on 4 Dec 2026):

- Item 5: `scripts/ci/check-manifest.sh` fails on any SMS, notification-listener or accessibility permission, on a service guarded by BIND_NOTIFICATION_LISTENER_SERVICE or BIND_ACCESSIBILITY_SERVICE, and on the Firebase push entries. It runs on the merged manifest in the apk job (build-apk.sh) and on the signed release APK (check-release-apk.sh, through aapt2).

Resolved 2026-12-04: built and merged on `build/v1` (c45175a), with code review fixes from `build/review-fixes`. CI run 47301943649 passed: tests, APK, and the emulator and smoke checks on Android 10 and 16.
Still open: the three release boxes need a real `v*` tag run, which is up to the owner.
