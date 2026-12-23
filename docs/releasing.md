# Releasing Mhizha

How a version reaches Users (spec sections 2 and 14). The workflows are `.github/workflows/release.yml` and `pages.yml`.

## Once, before the first release

1. Make the release key on your own computer, never in the repo: `keytool -genkeypair -keystore mhizha-release.jks -alias mhizha -keyalg RSA -keysize 4096 -validity 36500`. Keep copies on the encrypted USB stick and in your password manager or encrypted cloud storage.
2. Settings > Environments > New environment `release`: add yourself as a required reviewer, allow only tags `v*`, and add the environment secrets `MHIZHA_RELEASE_KEYSTORE_BASE64` (the .jks file, base64), `MHIZHA_RELEASE_KEYSTORE_PASSWORD`, `MHIZHA_RELEASE_KEY_ALIAS` and, if it differs, `MHIZHA_RELEASE_KEY_PASSWORD`.
3. Optional: repo variable `MHIZHA_RELEASE_CERT_SHA256` set to the key's certificate SHA-256 (`keytool -list -v -keystore mhizha-release.jks`). A release signed by any other key then fails.
4. Settings > Pages > Source: GitHub Actions. Settings > Environments > `github-pages`: allow tags `v*` as well as `main`, so publishing a release can deploy the site.

## Each release

1. On a branch: set `version` in `package.json` (for example `1.2.0`), add its notes at the top of `src/release/changes.ts`, run `pnpm sample-db` and commit `src/release/samples/mhizha-1.2.0.db`. Merge to main once CI passes.
2. Wait for main's CI run on the merged commit to pass, then tag that commit: `git tag v1.2.0` and `git push origin v1.2.0`.
3. Release checks the tag and reuses main's passing CI run on that commit (its first job names the run). Without one (tagged too early, or main's run failed), it runs the whole of CI itself first. Then approve the `release` environment. It builds one APK per CPU type, signs both with the release key and makes a draft release with them, their checksums and the notes: `mhizha.apk` (64-bit, arm64-v8a), the main download for most phones, and `mhizha-older-phones.apk` (32-bit, armeabi-v7a). The release log prints both sizes.
4. On the Galaxy S22 Ultra, download `mhizha.apk` from the draft and do each line of the release checklist in its notes (`src/release/checklist.ts`). Edit the draft to tick each box.
5. Publish the release. The site then moves to it: the Download button, the checksum and `version.json`, which the app's update check reads. The Site run judges the release by the checklist in its own notes: if the checklist is missing, has no boxes or a box is not ticked, the site stays on the previous release and the Site run says which. A line added to `src/release/checklist.ts` later does not fail it; the next release's notes carry that line.

Never delete or rename `release.yml`: its run number is the version code.

## If the release key is lost

Make a new key and replace the environment secrets (and `MHIZHA_RELEASE_CERT_SHA256`). The first release under it fails its key check against the last release: set the repo variable `MHIZHA_ALLOW_NEW_KEY` to that version (for example `1.3.0`) for that one release, and say in the notes that Users must make a Backup, uninstall, install the new build and Restore. The site and Help already explain this.
