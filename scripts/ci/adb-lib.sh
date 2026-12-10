# shellcheck shell=bash
# The adb helpers the emulator scripts share (launch-check.sh, smoke-run.sh).
# Source it after setting OUT (results folder), SUMMARY (summary.md), PKG and
# FAILED=0. Only adb and the runner's own shell tools are used.

note() { echo "$1" | tee -a "$SUMMARY"; }
pass() { note "- PASS: $1"; }
fail() { note "- **FAIL: $1**"; FAILED=1; }

# Dump the screen's accessibility tree to $OUT/<name>.xml and screenshot it.
capture() {
  sleep 2
  adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1
  adb pull /sdcard/ui.xml "$OUT/$1.xml" >/dev/null 2>&1 || echo '<none/>' > "$OUT/$1.xml"
  adb exec-out screencap -p > "$OUT/$1.png"
}

# has <name> <pattern>: the dump holds a node matching the pattern.
has() { grep -q -E "$2" "$OUT/$1.xml"; }

# Wait until the screen shows the given text (up to 90 s).
wait_for() {
  for _ in $(seq 1 45); do
    adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1
    adb shell cat /sdcard/ui.xml 2>/dev/null | grep -q "$1" && return 0
    sleep 2
  done
  return 1
}

# Wait until the phone's Share menu is in front (up to 90 s).
wait_for_share() {
  for _ in $(seq 1 45); do
    adb shell dumpsys window 2>/dev/null | grep -E 'mCurrentFocus|mFocusedApp' | grep -q -E 'Chooser|Resolver' && return 0
    sleep 2
  done
  return 1
}

# back_until <text> <n>: press Back one at a time until the screen shows the text (at most n presses).
back_until() {
  for _ in $(seq 1 "$2"); do
    adb shell input keyevent KEYCODE_BACK
    sleep 1
    adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1
    adb shell cat /sdcard/ui.xml 2>/dev/null | grep -q "$1" && return 0
  done
  return 1
}

# The centre of the first node matching a grep -E pattern, as "x y".
centre_of() {
  adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1
  local b
  b=$(adb shell cat /sdcard/ui.xml | tr '>' '\n' | grep -E "$1" | head -1 |
    grep -o 'bounds="\[[0-9]*,[0-9]*\]\[[0-9]*,[0-9]*\]"' | grep -o '[0-9]*' | tr '\n' ' ')
  # shellcheck disable=SC2086
  set -- $b
  [ $# -eq 4 ] || return 1
  echo "$(( ($1 + $3) / 2 )) $(( ($2 + $4) / 2 ))"
}

# Tap the centre of the first node whose content-desc or text is exactly $1 (a grep -E pattern), once.
tap_once() {
  local xy
  xy=$(centre_of "(content-desc|text)=\"$1\"") || return 1
  # shellcheck disable=SC2086
  adb shell input tap $xy
}

# tap, trying again: a busy 2 GB emulator now and then fails a dump or an input.
tap() {
  local _try
  for _try in 1 2 3; do
    tap_once "$1" && return 0
    sleep 3
  done
  return 1
}

# Tap the text field whose label is exactly $1, a grep -E pattern: escape ( ) ? as \( \) \?.
tap_field() {
  local xy
  xy=$(centre_of "class=\"android.widget.EditText\".*content-desc=\"$1\"|content-desc=\"$1\".*class=\"android.widget.EditText\"") || return 1
  # shellcheck disable=SC2086
  adb shell input tap $xy
}

# sign_at_first_issue <name>: the first Issue asks "Draw your signature"; draw
# two strokes in the Signature box, screenshot the sheet as <name>, then tap
# Save and issue. Fails (returns 1) when the sheet does not show.
sign_at_first_issue() {
  local name="$1" b
  wait_for 'Draw your signature' || return 1
  b=$(adb shell cat /sdcard/ui.xml | tr '>' '\n' | grep -E 'content-desc="Signature box"' | head -1 |
    grep -o 'bounds="\[[0-9]*,[0-9]*\]\[[0-9]*,[0-9]*\]"' | grep -o '[0-9]*' | tr '\n' ' ')
  # shellcheck disable=SC2086
  set -- $b
  [ $# -eq 4 ] || return 1
  local x1=$(( $1 + 40 )) x2=$(( $3 - 40 )) y1=$(( $2 + 40 )) y2=$(( $4 - 40 ))
  adb shell input swipe "$x1" "$y2" "$(( (x1 + x2) / 2 ))" "$y1" 400
  adb shell input swipe "$(( (x1 + x2) / 2 ))" "$y1" "$x2" "$y2" 400
  capture "$name"
  tap 'Save and issue'
}

# Tap the first text field on the screen.
tap_first_field() {
  local xy
  xy=$(centre_of 'class="android.widget.EditText"') || return 1
  # shellcheck disable=SC2086
  adb shell input tap $xy
}

# Close the on-screen keyboard if it is open (Back would otherwise reach the app).
hide_keyboard() {
  if adb shell dumpsys input_method | grep -q 'mInputShown=true'; then
    adb shell input keyevent KEYCODE_BACK
  fi
  sleep 1
}

# Scroll a screen to its end, or back to its top.
to_end() { for _ in 1 2 3 4; do adb shell input swipe 360 1000 360 250 200; done; sleep 1; }
to_top() { for _ in 1 2 3 4; do adb shell input swipe 360 250 360 1000 200; done; sleep 1; }

# Start the app afresh from the launcher.
launch() {
  adb shell am force-stop "$PKG"
  adb shell monkey -p "$PKG" -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1
}

# open_link <url>: start the app afresh on one of the test build's links.
open_link() {
  adb shell am force-stop "$PKG"
  adb shell am start -W -a android.intent.action.VIEW -d "$1" "$PKG" >/dev/null 2>&1
}
