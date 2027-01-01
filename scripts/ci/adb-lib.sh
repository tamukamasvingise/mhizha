# shellcheck shell=bash
# The adb helpers the emulator scripts share (launch-check.sh, smoke-run.sh).
# Source it after setting OUT (results folder), SUMMARY (summary.md), PKG and
# FAILED=0. Only adb and the runner's own shell tools are used.

# This folder, for the Python helpers beside it, and the Python that runs them
# (Windows calls it `python`, so the tests name it there).
CI_SCRIPTS="$(dirname "${BASH_SOURCE[0]}")"
PYTHON="${PYTHON:-python3}"

note() { echo "$1" | tee -a "$SUMMARY"; }
# A run of failures means the app is off the path the script expects (a stalled
# emulator, a sheet left open), and every later check would wait out its own
# timeout until the job's time runs out. Stop after this many in a row instead.
STREAK=0
MAX_STREAK=10
pass() { note "- PASS: $1"; STREAK=0; }
fail() {
  note "- **FAIL: $1**"
  FAILED=1
  STREAK=$((STREAK + 1))
  if android_crashed; then
    note ""
    note "Stopped: Android crashed. The emulator's own system died, so the failure above and anything after it say little about the app. Run the job again; if it happens again at the same step, look at crash-logcat.txt."
    stop_now
  fi
  if [ "$STREAK" -ge "$MAX_STREAK" ]; then
    note ""
    note "Stopped: $MAX_STREAK checks failed in a row, so the app is no longer where the script expects it. The first of them is the one to look at."
    stop_now
  fi
}

# android_crashed: Android itself died since the phone started, not just the
# app: a DeadSystemException in the crash log, or its keyboard service gone.
# A phone that does not answer is not counted as crashed.
android_crashed() {
  adb logcat -d -b crash 2>/dev/null | grep -c 'DeadSystem' | grep -qv '^0$' && return 0
  adb shell service check input_method 2>/dev/null | grep -q 'not found'
}

# Keep the crash log and the summary, and end the run as failed.
stop_now() {
  adb logcat -d -b crash > "$OUT/crash-logcat.txt" 2>/dev/null
  [ -n "${GITHUB_STEP_SUMMARY:-}" ] && cat "$SUMMARY" >> "$GITHUB_STEP_SUMMARY"
  exit 1
}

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

# tap, trying again for up to 60 s: a busy emulator now and then fails a dump or
# an input, or stalls for most of a minute (seen on API 36).
tap() {
  local until=$((SECONDS + 60))
  while :; do
    tap_once "$1" && return 0
    [ "$SECONDS" -ge "$until" ] && return 1
    sleep 3
  done
}

# open_more <row> <page>: tap the More details row whose label matches $1 (as
# tap), then wait until its page shows $2 (a grep pattern for a node only that
# page has). A busy emulator now and then drops the tap, and typing before the
# page is in front goes nowhere, so when the page has not opened, tap once more.
open_more() {
  local _try
  for _try in 1 2; do
    tap "$1" && wait_for "$2" && return 0
  done
  return 1
}

# Tap the text field whose label is exactly $1, a grep -E pattern: escape ( ) ? as \( \) \?.
# Returns only once the field has focus, tapping again for up to 20 s: text typed
# while a sheet is still sliding in, or after a dropped tap, goes nowhere.
tap_field() {
  local node="class=\"android.widget.EditText\".*content-desc=\"$1\"|content-desc=\"$1\".*class=\"android.widget.EditText\""
  local until=$((SECONDS + 20)) xy
  while :; do
    if xy=$(centre_of "$node"); then
      # shellcheck disable=SC2086
      adb shell input tap $xy
      sleep 1
      adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1
      adb shell cat /sdcard/ui.xml | tr '>' '\n' | grep -E "$node" | head -1 | grep -q 'focused="true"' && return 0
    fi
    [ "$SECONDS" -ge "$until" ] && return 1
    sleep 2
  done
}

# field_node <label>: the dump line of the text field labelled $1 (a grep -E
# pattern), from a fresh dump. Prints nothing when it is not on screen.
field_node() {
  adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1
  adb shell cat /sdcard/ui.xml | tr '>' '\n' |
    grep -E "class=\"android.widget.EditText\".*content-desc=\"$1\"|content-desc=\"$1\".*class=\"android.widget.EditText\"" | head -1
}

# type_into <label> <text>: tap the field labelled $1 (as tap_field), type $2 (adb
# input text: %s for a space), then read the field back. When the text is not
# there, as a busy emulator can drop typing even into a focused field (seen on
# API 36), keep what the screen shows (typing_lost), close the keyboard, let
# the screen settle, then clear what the field holds and type it again, up to
# 3 times. A password field shows only dots, so it is typed once and not read back.
type_into() {
  local want="${2//%s/ }" node have _try
  for _try in 1 2 3; do
    if [ "$_try" -gt 1 ]; then
      # A fresh tap after the keyboard has closed starts a new connection to
      # it, rather than typing again into the one the text was lost in.
      hide_keyboard
      sleep 2
    fi
    tap_field "$1" || continue
    if [ "$_try" -gt 1 ]; then
      have=$(field_node "$1" | sed -n 's/.* text="\([^"]*\)".*/\1/p')
      # On an empty field some Android versions report the label as its text;
      # deleting that many characters from an empty field does no harm.
      # shellcheck disable=SC2046
      [ -n "$have" ] && adb shell input keyevent KEYCODE_MOVE_END $(printf 'KEYCODE_DEL %.0s' $(seq "${#have}"))
    fi
    adb shell input text "$2"
    sleep 1
    node=$(field_node "$1")
    echo "$node" | grep -q 'password="true"' && return 0
    have=$(echo "$node" | sed -n 's/.* text="\([^"]*\)".*/\1/p')
    [ "$have" = "$want" ] && return 0
    note "- (typing into $1 gave \"$have\", not \"$want\": typing it again)"
    typing_lost "$_try"
  done
  return 1
}

# clear_field <label>: tap the field labelled $1 (as tap_field) and delete what
# it was filled in with, so type_into starts from an empty field.
clear_field() {
  tap_field "$1" || return 1
  # shellcheck disable=SC2046
  adb shell input keyevent KEYCODE_MOVE_END $(printf 'KEYCODE_DEL %.0s' $(seq 12))
}

# typing_lost <try>: keep what a lost typing leaves behind in $OUT (a screenshot,
# the screen's tree, and which window and field hold the keyboard), so the cause
# can be read from the run's results rather than guessed.
LOST=0
typing_lost() {
  LOST=$((LOST + 1))
  local name="typing-lost-$LOST-try-$1"
  adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1
  adb pull /sdcard/ui.xml "$OUT/$name.xml" >/dev/null 2>&1
  adb exec-out screencap -p > "$OUT/$name.png"
  {
    adb shell dumpsys window 2>/dev/null | grep -E 'mCurrentFocus|mFocusedApp'
    adb shell dumpsys input_method 2>/dev/null | grep -E 'mInputShown|mServedView|mCurFocusedWindow|mCurClient'
  } > "$OUT/$name.txt"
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

# in_night yes|no: the phone says its dark theme is on (yes) or off (no).
in_night() { timeout 10 adb shell cmd uimode night | grep -q "Night mode: $1"; }

# restart_phone: restart the emulator and wait until it is up again. For a
# moment after `adb reboot` the old system still answers, "boot completed"
# included, so wait for a new boot ID. Without the old ID the two can't be told
# apart, so a phone whose ID can't be read in 10 tries is not restarted (returns
# 1). Gives up on the restart (returns 1) after 120 tries: about 4 minutes, 14 if
# every adb call hangs.
restart_phone() {
  local id=/proc/sys/kernel/random/boot_id before='' state _try
  for _try in $(seq 1 10); do
    before=$(timeout 10 adb shell cat "$id" 2>/dev/null | tr -d '\r')
    [ -n "$before" ] && break
    sleep 2
  done
  [ -n "$before" ] || return 1
  timeout 30 adb reboot
  # RESTART_TRIES: the tests, where nothing takes time, wait for fewer.
  for _ in $(seq 1 "${RESTART_TRIES:-120}"); do
    sleep 2
    # The boot ID, a space, then 1 once Android is up.
    state=$(timeout 5 adb shell "cat $id; getprop sys.boot_completed" 2>/dev/null | tr -d '\r' | tr '\n' ' ')
    case "$state" in
      "$before "*) ;;
      ?*' 1 ')
        timeout 10 adb shell input keyevent KEYCODE_WAKEUP
        timeout 10 adb shell wm dismiss-keyguard >/dev/null 2>&1 || true
        sleep 5
        return 0 ;;
    esac
  done
  return 1
}

# set_night light|dark: switch the phone's dark theme and check that it did.
# Android 10 locks the day/night mode against `cmd uimode`, so there the secure
# setting is written and the emulator restarted to pick it up, twice at most.
# A phone that still did not switch is one failure, named here, and page_is
# leaves that mode's colour alone: PHONE_MODE is the mode the phone took, or empty.
PHONE_MODE=
set_night() {
  local yes=no val=1 try
  [ "$1" = dark ] && yes=yes val=2
  PHONE_MODE=
  for try in 1 2 3; do
    timeout 10 adb shell settings put secure ui_night_mode "$val"
    timeout 10 adb shell cmd uimode night "$yes" >/dev/null
    if in_night "$yes"; then PHONE_MODE="$1"; break; fi
    [ "$try" = 3 ] && break
    note "  ($1: not switched yet, restarting the phone, $try of 2)"
    # Android saves a changed setting a moment later; a restart before that loses it.
    sleep 3
    restart_phone || note "  ($1: the phone did not restart in time)"
  done
  note "  ($1: $(timeout 10 adb shell cmd uimode night | tr -d '\r'))"
  if [ "$PHONE_MODE" = "$1" ]; then pass "$1: the phone switched to $1 mode"; else fail "$1: the phone switched to $1 mode"; fi
}

# page_is <name> light|dark: the page behind the empty state has that theme's colour.
# Skipped when the phone never switched to that mode (set_night has failed it).
page_is() {
  local rgb r
  if [ "$PHONE_MODE" != "$2" ]; then
    note "- SKIPPED: $2: page colour follows the phone (the phone is not in $2 mode, and nor are this mode's screenshots)"
    return
  fi
  rgb=$("$PYTHON" -I "$CI_SCRIPTS/pixel.py" "$OUT/$1.png" 360 640 2>/dev/null)
  r=${rgb%% *}
  if [ -z "$r" ]; then fail "$2: page colour readable"; return; fi
  if [ "$2" = dark ] && [ "$r" -lt 64 ]; then pass "$2: page is dark ($rgb)";
  elif [ "$2" = light ] && [ "$r" -gt 192 ]; then pass "$2: page is light ($rgb)";
  else fail "$2: page colour follows the phone (got $rgb)"; fi
}

# phone_sizes: the phone's own density, its width and its height in pixels, as "d w h".
phone_sizes() {
  local d s
  d=$(timeout 10 adb shell wm density | tr -d '\r' | sed -n 's/^Physical density: //p')
  s=$(timeout 10 adb shell wm size | tr -d '\r' | sed -n 's/^Physical size: //p')
  echo "$d ${s/x/ }"
}

# Put the text size back to $FONT_WAS and the display size to the phone's own.
restore_sizes() {
  if [ -z "$FONT_WAS" ] || [ "$FONT_WAS" = null ]; then timeout 10 adb shell settings delete system font_scale >/dev/null
  else timeout 10 adb shell settings put system font_scale "$FONT_WAS"; fi
  timeout 10 adb shell wm density reset
}

# tab_names_at_largest: Home at the largest text and display size this Android
# offers, as home-largest: every tab name must be there, inside the screen and
# on one line (tab_names.py). Both sizes are put back before anything is
# judged, and by the exit trap if the script is stopped before that. About 15 s.
tab_names_at_largest() {
  local what='largest text and display' api font density physical width height took why until
  api=$(timeout 10 adb shell getprop ro.build.version.sdk | tr -d '\r')
  # Settings offers text up to 200% from Android 14 on, 130% before.
  font=1.3; [ "${api:-0}" -ge 34 ] && font=2.0
  read -r physical width height <<< "$(phone_sizes)"
  if [ -z "$height" ]; then fail "$what: the phone's own sizes can be read"; return; fi
  # Its largest display size: 1.5 times the phone's own density, but never
  # leaving less than 320 dp across.
  density=$(( (width < height ? width : height) / 2 ))
  [ "$density" -gt $((physical * 3 / 2)) ] && density=$((physical * 3 / 2))
  [ "$density" -lt "$physical" ] && density=$physical
  FONT_WAS=$(timeout 10 adb shell settings get system font_scale | tr -d '\r')
  trap restore_sizes EXIT
  timeout 10 adb shell settings put system font_scale "$font"
  timeout 10 adb shell wm density "$density"
  took="$(timeout 10 adb shell settings get system font_scale | tr -d '\r') $(timeout 10 adb shell wm density | tr -d '\r' | tail -1 | grep -o '[0-9]*$')"
  sleep 2
  launch
  until=$((SECONDS + 30))
  while [ "$SECONDS" -lt "$until" ]; do
    timeout 10 adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1
    timeout 10 adb shell cat /sdcard/ui.xml 2>/dev/null | grep -q 'content-desc="Customers"' && break
    sleep 1
  done
  capture home-largest
  restore_sizes
  trap - EXIT
  if [ "$took" != "$font $density" ]; then fail "$what: the phone took the sizes (wanted $font $density, got $took)"; return; fi
  if why=$("$PYTHON" -I "$CI_SCRIPTS/tab_names.py" "$OUT/home-largest.xml" "$density" "$width" "$height"); then
    pass "$what: all four tab names on one line (text $font times, density $density)"
  else fail "$what: all four tab names on one line ($why)"; fi
}
