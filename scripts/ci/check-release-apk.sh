#!/usr/bin/env bash
# Checks a signed release APK before it is attached to the draft release.
# Usage: check-release-apk.sh <apk> <version> <abi>
# Each release APK carries one CPU type's native code (ticket 10):
# mhizha.apk arm64-v8a, mhizha-older-phones.apk armeabi-v7a.
# - the permanent package, the tag's version, only the one ABI given;
# - no SMS, notification-listener, accessibility or Firebase push entries
#   (check-manifest.sh);
# - the certificate matches the repo variable MHIZHA_RELEASE_CERT_SHA256 when set;
# - against the last published release (when there is one): a higher version
#   code, so it installs over it, and the same key, so Android accepts it,
#   unless the repo variable MHIZHA_ALLOW_NEW_KEY names this version.
# Needs GH_TOKEN for the last release.
set -euo pipefail

APK="$1"
VERSION="$2"
ABI="${3:?Usage: check-release-apk.sh <apk> <version> <abi>}"
BT="$ANDROID_HOME/build-tools/$(ls "$ANDROID_HOME/build-tools" | sort -V | tail -1)"
FAILED=0
fail() { echo "::error::$1"; FAILED=1; }
# A space before the field's name, so "name" does not match compileSdkVersionCodename.
field() { "$BT/aapt2" dump badging "$1" | sed -n "s/^package:.* $2='\([^']*\)'.*/\1/p"; }
# The first signer's digest, in either apksigner format: "Signer #1 certificate
# SHA-256 digest: ..." or the newer "V3.0 Signer: certificate SHA-256 digest: ...".
cert() {
  "$BT/apksigner" verify --print-certs "$1" |
    awk -F 'certificate SHA-256 digest: ' 'NF > 1 && !seen { print $2; seen = 1 }' |
    tr -d ':' | tr 'A-F' 'a-f'
}

PKG=$(field "$APK" name)
CODE=$(field "$APK" versionCode)
NAME=$(field "$APK" versionName)
ABIS=$("$BT/aapt2" dump badging "$APK" | sed -n 's/^native-code: //p')
CERT=$(cert "$APK")
echo "Package $PKG, version $NAME, version code $CODE, ABIs $ABIS"
echo "Signed by the certificate with SHA-256 $CERT"

[ "$PKG" = io.github.tamukamasvingise.mhizha ] || fail "The package is $PKG, not io.github.tamukamasvingise.mhizha."
[ "$NAME" = "$VERSION" ] || fail "The APK's version is $NAME, not $VERSION."
[ "$ABIS" = "'$ABI'" ] || fail "The APK carries $ABIS; it must carry only $ABI."
WANT=$(printf '%s' "${MHIZHA_RELEASE_CERT_SHA256:-}" | tr -d ': ' | tr 'A-F' 'a-f')
if [ -n "$WANT" ] && [ "$CERT" != "$WANT" ]; then
  fail "Signed by $CERT, not the release key $WANT (repo variable MHIZHA_RELEASE_CERT_SHA256)."
fi

# No SMS, notification-listener, accessibility or Firebase push entries in the APK itself.
bash "$(dirname "$0")/check-manifest.sh" "$APK" || fail "The APK's manifest declares something Mhizha must not (see above)."

PREV="${RUNNER_TEMP:-$(mktemp -d)}/previous"
rm -rf "$PREV"
if gh release download --pattern mhizha.apk --dir "$PREV" 2>/dev/null; then
  PREV_CODE=$(field "$PREV/mhizha.apk" versionCode)
  PREV_CERT=$(cert "$PREV/mhizha.apk")
  echo "The last published release: version code $PREV_CODE, certificate $PREV_CERT"
  [ "$CODE" -gt "$PREV_CODE" ] || fail "Version code $CODE is not above the last release's $PREV_CODE, so it would not install over it."
  if [ "$CERT" != "$PREV_CERT" ]; then
    if [ "${MHIZHA_ALLOW_NEW_KEY:-}" = "$VERSION" ]; then
      echo "::warning::Signed with a new key (repo variable MHIZHA_ALLOW_NEW_KEY=$VERSION). Users must Backup, uninstall, install and Restore."
    else
      fail "Signed with a different key from the last release, so it cannot install over it. If the key really changed, see docs/releasing.md."
    fi
  fi
else
  echo "No published release yet: nothing to compare with."
fi
exit "$FAILED"
