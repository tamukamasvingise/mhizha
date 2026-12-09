#!/usr/bin/env bash
# Fails if any image of Expo's Android project template is still in the
# prebuilt project's res folder, so none reaches the APK (spec, The mark: every
# Expo template image goes). Run after prebuild.
# Usage: check-no-template-images.sh [<res folder>, default android/app/src/main/res]
set -euo pipefail

RES="${1:-android/app/src/main/res}"
TEMPLATE=$(node -p "require('path').join(require('path').dirname(require.resolve('expo/package.json')), 'template.tgz')")
WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT

tar -xz -C "$WORK" < "$TEMPLATE"
find "$WORK" -path '*/res/*' \( -name '*.png' -o -name '*.webp' \) -exec sha256sum {} + | cut -d' ' -f1 | sort -u > "$WORK/template"
[ -s "$WORK/template" ] || { echo "No template images found in $TEMPLATE"; exit 1; }

left=0
while read -r hash file; do
  if grep -qx "$hash" "$WORK/template"; then echo "Expo template image left: $file"; left=1; fi
done < <(find "$RES" \( -name '*.png' -o -name '*.webp' \) -exec sha256sum {} +)
[ "$left" = 0 ] || exit 1
echo "No Expo template image in $RES ($(wc -l < "$WORK/template") template images checked)"
