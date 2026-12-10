#!/usr/bin/env bash
# Signs an APK. Usage: sign-apk.sh <in.apk> <out.apk>
# A `.test` APK by default: the keystore from the MHIZHA_TEST_* secrets when
# set (see ci.yml), otherwise a throwaway key for this run only.
# MHIZHA_KEY=release (release.yml only, inside the `release` environment):
# the release keystore from the MHIZHA_RELEASE_* environment secrets, with no
# fallback. Never writes a key into the repo: keys live in $RUNNER_TEMP, are
# deleted after signing and die with the runner.
set -euo pipefail

IN="$1"
OUT="$2"
KIND="${MHIZHA_KEY:-test}"
KEYS="${RUNNER_TEMP:-$(mktemp -d)}/$KIND-keys"
mkdir -p "$KEYS"
KS="$KEYS/$KIND.keystore"
trap 'rm -f "$KS" "$KEYS/aligned.apk"' EXIT

if [ "$KIND" = release ]; then
  echo "Signing with the release key."
  : "${MHIZHA_RELEASE_KEYSTORE_BASE64:?MHIZHA_RELEASE_KEYSTORE_BASE64 is not set in the release environment}"
  printf '%s' "$MHIZHA_RELEASE_KEYSTORE_BASE64" | base64 -d > "$KS"
  STORE_PASS="${MHIZHA_RELEASE_KEYSTORE_PASSWORD:?MHIZHA_RELEASE_KEYSTORE_PASSWORD is not set}"
  ALIAS="${MHIZHA_RELEASE_KEY_ALIAS:?MHIZHA_RELEASE_KEY_ALIAS is not set}"
  KEY_PASS="${MHIZHA_RELEASE_KEY_PASSWORD:-$STORE_PASS}"
elif [ -n "${MHIZHA_TEST_KEYSTORE_BASE64:-}" ]; then
  echo "Signing with the test keystore from repo secrets."
  printf '%s' "$MHIZHA_TEST_KEYSTORE_BASE64" | base64 -d > "$KS"
  STORE_PASS="${MHIZHA_TEST_KEYSTORE_PASSWORD:?MHIZHA_TEST_KEYSTORE_PASSWORD is not set}"
  ALIAS="${MHIZHA_TEST_KEY_ALIAS:?MHIZHA_TEST_KEY_ALIAS is not set}"
  KEY_PASS="${MHIZHA_TEST_KEY_PASSWORD:-$STORE_PASS}"
else
  echo "::warning::No test keystore secret: signing with a throwaway key. This APK cannot install over a .test build from another run."
  STORE_PASS="$(openssl rand -hex 16)"
  KEY_PASS="$STORE_PASS"
  ALIAS=throwaway
  keytool -genkeypair -keystore "$KS" -storepass "$STORE_PASS" -keypass "$KEY_PASS" \
    -alias "$ALIAS" -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Mhizha throwaway test key" >/dev/null
fi

BT="$ANDROID_HOME/build-tools/$(ls "$ANDROID_HOME/build-tools" | sort -V | tail -1)"
"$BT/zipalign" -f -p 4 "$IN" "$KEYS/aligned.apk"
# Passwords go through the environment, not the command line.
export STORE_PASS KEY_PASS
"$BT/apksigner" sign --ks "$KS" --ks-pass env:STORE_PASS --ks-key-alias "$ALIAS" \
  --key-pass env:KEY_PASS --out "$OUT" "$KEYS/aligned.apk"
"$BT/apksigner" verify --print-certs "$OUT" | grep -v -i 'sha-1'
ls -l "$OUT"
