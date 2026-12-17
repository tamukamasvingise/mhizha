#!/usr/bin/env bash
# Builds the unsigned-for-us `.test` release APK (the template signs it with the
# debug key; sign-apk.sh re-signs it). Usage: build-apk.sh <output folder>
# Test builds carry x86_64 for the emulator besides the two phone ABIs:
# one APK, $OUT/unsigned.apk.
# MHIZHA_APK_PER_ABI=1 (release.yml, ticket 10): one APK for each ABI in
# MHIZHA_ABIS instead, $OUT/unsigned-<abi>.apk, each carrying only that ABI's
# native code, so each download is smaller. Gradle builds them one after the
# other; the JavaScript bundle and resources are built once and reused.
set -euo pipefail

OUT="$1"
ABIS="${MHIZHA_ABIS:-arm64-v8a,armeabi-v7a,x86_64}"
mkdir -p "$OUT"
OUT="$(cd "$OUT" && pwd)"
# Each build: the ABIs it carries and the name of its APK.
if [ "${MHIZHA_APK_PER_ABI:-}" = 1 ]; then
  BUILDS=""
  for abi in ${ABIS//,/ }; do BUILDS="$BUILDS $abi:unsigned-$abi.apk"; done
else
  BUILDS="$ABIS:unsigned.apk"
fi

pnpm expo prebuild --platform android --clean --no-install
# The mark: the chevron images replaced every Expo template image.
bash "$(dirname "$0")/check-no-template-images.sh" android/app/src/main/res
(cd android && for build in $BUILDS; do
  ./gradlew assembleRelease -PreactNativeArchitectures="${build%%:*}" --no-daemon
  cp app/build/outputs/apk/release/app-release.apk "$OUT/${build#*:}"
done)

echo "Permissions in the APK manifest:"
grep -o 'android.permission.[A-Z_]*' android/app/src/main/AndroidManifest.xml | sort -u || true

# Reminders (ticket 20): the merged manifest (with the libraries' own) must let
# Mhizha ask to notify and set reminders again after a restart.
MERGED=$(find android/app/build/intermediates -name AndroidManifest.xml -path '*merged_manifest*release*' | head -1)
echo "Merged manifest: ${MERGED:-not found}"
for perm in POST_NOTIFICATIONS RECEIVE_BOOT_COMPLETED; do
  if [ -n "$MERGED" ] && grep -q "android.permission.$perm" "$MERGED"; then echo "Has $perm"
  else echo "Missing $perm in the merged manifest"; exit 1; fi
done
grep -q 'android.intent.action.BOOT_COMPLETED' "$MERGED" && echo "Has the boot receiver" || { echo "Missing the boot receiver"; exit 1; }
# No SMS, notification-listener, accessibility or Firebase push entries.
bash "$(dirname "$0")/check-manifest.sh" "$MERGED"
ls -l "$OUT"
