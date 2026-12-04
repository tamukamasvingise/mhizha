#!/usr/bin/env bash
# The smoke run (spec section 14): on a new install of the `.test` APK, with
# adb alone, the main flow end to end. Setup, add a Customer with a Job, a
# Quotation marked Accepted and turned into an Invoice, a Payment with its
# Receipt, the Invoice PDF made and readable, a Backup through the Share menu,
# then a Restore of that Backup through the phone's file picker, which brings
# back the records and the PDF and drops a Customer added after the Backup.
#
# Needs a Google APIs emulator image: the Backup file and the PDF live in the
# app's private storage, and only those images let `su` read them. The Backup
# is pulled while the app asks "Did you save the backup somewhere safe?" (it
# deletes its copy on the answer) and pushed to Downloads for the picker.
#
# Usage: smoke-run.sh <apk> <results folder>. Exits non-zero if any check
# fails; summary.md says which. Screens are saved for each step.
set -uo pipefail

APK="$1"
OUT="$2"
PKG=io.github.tamukamasvingise.mhizha.test
DATA=/data/user/0/$PKG
PASSWORD=smokepass1
PICKED=Mhizha-backup-smoke.mhizha
mkdir -p "$OUT"
SUMMARY="$OUT/summary.md"
FAILED=0

note() { echo "$1" | tee -a "$SUMMARY"; }
pass() { note "- PASS: $1"; }
fail() { note "- **FAIL: $1**"; FAILED=1; }
step() { note ""; note "## $1"; }

# --- Screen helpers (as in launch-check.sh) ---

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

# Tap the first node whose content-desc or text is exactly $1 (a grep -E
# pattern). A busy 2 GB emulator now and then fails a dump or an input, so try again.
tap() {
  local xy _try
  for _try in 1 2 3; do
    # shellcheck disable=SC2046
    xy=$(centre_of "(content-desc|text)=\"$1\"") && { adb shell input tap $xy; return 0; }
    sleep 3
  done
  return 1
}

# Tap the text field whose label is exactly $1.
tap_field() {
  local xy
  xy=$(centre_of "class=\"android.widget.EditText\".*content-desc=\"$1\"|content-desc=\"$1\".*class=\"android.widget.EditText\"") || return 1
  # shellcheck disable=SC2086
  adb shell input tap $xy
}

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

to_end() { for _ in 1 2 3 4; do adb shell input swipe 360 1000 360 250 200; done; sleep 1; }

# scroll_to_tap <pattern>: tap it, scrolling down a little at a time until it shows.
scroll_to_tap() {
  for _ in 1 2 3 4 5; do
    tap "$1" && return 0
    adb shell input swipe 360 1000 360 500 300
    sleep 1
  done
  return 1
}

# Save what the app logged, for a failed step.
save_log() {
  local pid
  pid=$(adb shell pidof "$PKG" | tr -d '\r')
  [ -n "$pid" ] && adb logcat -d --pid="$pid" > "$OUT/$1-logcat.txt" 2>/dev/null
}

# --- Files in the app's private storage ---

# private_file <glob under the app's data folder> <local file>: copy it out with su.
private_file() {
  adb exec-out "su 0 sh -c 'cat $DATA/$1'" > "$2" 2>/dev/null
  [ -s "$2" ]
}

# pdf_opens <file> <name>: a whole PDF a reader can open, with one page or more.
pdf_opens() {
  local pages
  if [ "$(head -c 5 "$1")" != '%PDF-' ]; then fail "$2 starts as a PDF"; return; fi
  if ! tail -c 64 "$1" | grep -a -q '%%EOF'; then fail "$2 is complete (ends with %%EOF)"; return; fi
  grep -a -q 'startxref' "$1" || { fail "$2 has its table of contents (startxref)"; return; }
  pages=$(grep -a -o -E '/Type ?/Page([^s]|$)' "$1" | wc -l)
  if [ "$pages" -ge 1 ]; then pass "$2 is a whole PDF with $pages page(s) ($(wc -c < "$1") bytes)"; else fail "$2 has a page"; fi
}

# pick_file <name>: in the phone's file picker, find the file (Recent, else Downloads) and pick it.
pick_file() {
  local _try
  wait_for 'com.android.documentsui\|com.google.android.documentsui' || return 1
  for _try in 1 2 3; do
    sleep 2
    tap "$1" && return 0
    tap 'Show roots' && sleep 2 && tap 'Downloads' && sleep 3
    tap "$1" && return 0
  done
  return 1
}

# --- The run ---

echo "# Smoke run" > "$SUMMARY"
note ""
note "Emulator: Android $(adb shell getprop ro.build.version.release | tr -d '\r'), API $(adb shell getprop ro.build.version.sdk | tr -d '\r'), $(adb shell wm size | tr -d '\r' | sed 's/Physical size: //'), $(adb shell grep MemTotal /proc/meminfo | tr -d '\r' | tr -s ' ')"

adb uninstall "$PKG" >/dev/null 2>&1 || true
if INSTALL=$(adb install "$APK" 2>&1); then pass "installs"; else fail "installs: $INSTALL"; exit 1; fi
if adb shell su 0 id 2>/dev/null | grep -q 'uid=0'; then pass "su reads the app's storage (Google APIs image)"; else
  fail "su reads the app's storage: this run needs a Google APIs image"; fi

# On the 2 GB emulator Google Play services runs out of memory and restarts over
# and over. Mhizha does not use it, so it is switched off there.
MEM_KB=$(adb shell grep MemTotal /proc/meminfo | tr -d '\r' | tr -s ' ' | cut -d' ' -f2)
if [ "${MEM_KB:-0}" -lt 3000000 ]; then
  note "  (switch off com.google.android.gms: $(adb shell pm disable-user --user 0 com.google.android.gms 2>&1 | tr -d '\r'))"
fi
adb shell cmd uimode night no >/dev/null 2>&1
adb shell monkey -p "$PKG" -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1

step "setup"
if wait_for 'Start new'; then pass "a new install offers Start new"; else fail "a new install offers Start new"; capture setup-first; fi
tap 'Start new' || fail "tap Start new"
wait_for 'What is your business called?' && pass "Start new opens setup" || fail "Start new opens setup"
tap_first_field && adb shell input text 'Demo%sBuilding%sServices' || fail "type the business name"
hide_keyboard
for s in contact look payment signature numbers start period opening presales; do
  tap Next || { fail "tap Next towards $s"; break; }
  sleep 1
done
capture setup-last
tap Finish || fail "tap Finish"
if wait_for 'Welcome to Mhizha'; then pass "setup ends on Home"; else fail "setup ends on Home"; fi
capture home

step "Customer, with a Job"
tap Customers && tap 'Add a Customer' || fail "open New Customer"
wait_for 'Fill in from phone contacts' || fail "New Customer opens"
tap_field Name && adb shell input text 'Test%sCustomer' || fail "type the Customer's name"
tap_field 'Phone \(optional\)' && adb shell input text '0771234567' || fail "type the phone"
hide_keyboard
to_end
tap 'Save Customer' || fail "save the Customer"
sleep 2
adb shell input keyevent KEYCODE_BACK
tap Customers
capture customers
has customers 'Test Customer' && pass "the Customer is listed" || fail "the Customer is listed"
tap 'Test Customer, Main site' || fail "open the Customer"
tap 'Add Job' && sleep 1 || fail "open New Job"
tap_field 'What is the work\?' || true
adb shell input text 'Kitchen%srewiring'
hide_keyboard
tap 'Add Job' || fail "add the Job"
wait_for 'Mark Job Done' && pass "the Job is added, Open" || fail "the Job is added, Open"
capture job
back_until 'content-desc="Settings"' 4 || fail "back to the tabs"

step "Quotation, Accepted"
tap Home
tap 'New Quotation, Invoice, Payment or Customer' && tap 'Quotation, Offer a price for a Job' || fail "New offers a Quotation"
wait_for 'Who is it for?' && tap 'Test Customer' || fail "pick the Quotation's Customer"
wait_for 'Which Job?' && tap 'Kitchen rewiring, Main site, Open' || fail "pick the Quotation's Job"
wait_for 'What are you quoting for?' || fail "the Quotation asks for its lines"
tap 'Type a line' || fail "open Type a line"
tap_field Description && adb shell input text 'Wiring' || fail "type the line"
hide_keyboard
tap_field 'Unit price \(US\$\)' && adb shell input text '100' || fail "type the price"
hide_keyboard
tap 'Add line' || fail "add the line"
tap Next || fail "tap Next to check the Quotation"
wait_for 'Valid until' && to_end || fail "the Quotation's check step opens"
tap 'Issue QUO-0001' && sleep 1 && tap 'Issue QUO-0001' || fail "issue QUO-0001"
wait_for 'Issued · US\$100\.00' && pass "the Quotation is issued as QUO-0001" || fail "the Quotation is issued as QUO-0001"
capture quotation
tap 'Mark Accepted' && sleep 1 && tap 'Mark Accepted' || fail "mark it Accepted"
wait_for 'Accepted · US\$100\.00' && pass "the Quotation is Accepted" || fail "the Quotation is Accepted"

step "Invoice, from the Quotation"
tap 'Make an Invoice' || fail "tap Make an Invoice"
wait_for 'What are you charging for?' && capture invoice-lines || fail "the Invoice opens at its lines"
has invoice-lines 'Wiring' && pass "the Invoice copies the Quotation's lines" || fail "the Invoice copies the Quotation's lines"
tap Next && wait_for 'Check and issue' && to_end || fail "check the Invoice"
tap 'Issue INV-0001' && sleep 1 && tap 'Issue INV-0001' || fail "issue INV-0001"
wait_for 'Unpaid · US\$100\.00' && pass "the Invoice is issued as INV-0001, Unpaid" || fail "the Invoice is issued as INV-0001, Unpaid"
capture invoice

step "PDF of the Invoice"
if wait_for 'text="Share PDF"'; then pass "the PDF is made at issue"; else fail "the PDF is made at issue"; save_log pdf; fi
if private_file 'files/pdfs/*/INV-0001.pdf' "$OUT/INV-0001.pdf"; then pdf_opens "$OUT/INV-0001.pdf" "INV-0001.pdf"; else fail "INV-0001.pdf is kept in the app"; fi
tap 'Share PDF' && sleep 3 && capture invoice-share || fail "tap Share PDF"
has invoice-share 'android:id/(chooser|resolver)|com.android.intentresolver|Share INV-0001' &&
  pass "Share PDF opens the Share menu" || fail "Share PDF opens the Share menu"
adb shell input keyevent KEYCODE_BACK
wait_for 'Unpaid · US\$100\.00' || fail "back from the Share menu"

step "Payment, with its Receipt"
tap 'Record Payment' || fail "tap Record Payment"
wait_for 'What it pays, oldest first' || fail "Record Payment opens"
tap_field 'Amount received \(US\$\)' && adb shell input text '100' || fail "type the amount"
hide_keyboard
tap 'Check Payment' && wait_for 'Save and issue Receipt' || fail "check the Payment"
tap 'Save and issue Receipt' || fail "save the Payment"
wait_for 'Received · US\$100\.00' && pass "the Payment is saved with REC-0001" || fail "the Payment is saved with REC-0001"
if wait_for 'text="Share PDF"' || wait_for 'text="Share PDF"'; then pass "the Receipt PDF is made"; else fail "the Receipt PDF is made"; save_log receipt; fi
capture receipt
adb shell input keyevent KEYCODE_BACK
wait_for 'Paid · US\$100\.00' && pass "the Invoice is Paid" || fail "the Invoice is Paid"
capture invoice-paid
back_until 'content-desc="Settings"' 4 || fail "back to the tabs"

step "Backup"
tap Settings || fail "open Settings"
scroll_to_tap 'Back up, [^"]*' || fail "open Back up"
wait_for 'Backup password' || fail "Back up asks for a password"
tap_field 'Backup password' && adb shell input text "$PASSWORD" || fail "type the backup password"
tap_field 'Type it again' && adb shell input text "$PASSWORD" || fail "type it again"
hide_keyboard
tap 'Make the backup' || fail "tap Make the backup"
if wait_for_share; then pass "the Backup opens the Share menu"; else fail "the Backup opens the Share menu"; save_log backup; fi
capture backup-share
adb shell input keyevent KEYCODE_BACK
wait_for 'Did you save the backup somewhere safe' && pass "Back up asks if it was saved" || fail "Back up asks if it was saved"
# The app deletes its copy on the answer, so the file is taken now.
if private_file 'cache/backup/*.mhizha' "$OUT/backup.mhizha"; then
  if [ "$(head -c 13 "$OUT/backup.mhizha")" = 'MHIZHA BACKUP' ]; then pass "the Backup file is made ($(wc -c < "$OUT/backup.mhizha") bytes)"; else fail "the Backup file starts MHIZHA BACKUP"; fi
else
  fail "the Backup file is made"
fi
tap "Yes, it(.|&apos;)s saved" || fail "answer Yes"
# The weekly Backup reminder starts with this answer. Android 13 and later
# have not been asked to notify yet, so Mhizha says why, then Android asks.
if [ "$(adb shell getprop ro.build.version.sdk | tr -d '')" -ge 33 ]; then
  wait_for 'Allow reminders?' && pass "the first Backup asks to allow reminders" || fail "the first Backup asks to allow reminders"
  tap 'Allow reminders' || fail "tap Allow reminders"
  wait_for 'permission_allow_button' && tap 'Allow' || fail "allow notifications"
fi
wait_for 'Backed up on' && pass "Yes records the backup date" || fail "Yes records the backup date"
capture backup-done
back_until 'content-desc="Settings"' 3 || fail "back to the tabs"

# A Customer added after the Backup, which the Restore must drop.
tap 'New Quotation, Invoice, Payment or Customer' && tap 'Customer, A person or organisation you work for' || fail "New offers a Customer"
wait_for 'Fill in from phone contacts' || fail "New Customer opens from New"
tap_field Name && adb shell input text 'After%sBackup' || fail "type the second Customer's name"
hide_keyboard
to_end
tap 'Save Customer' || fail "save the second Customer"
sleep 2
back_until 'content-desc="Settings"' 3
tap Customers && capture customers-before-restore
has customers-before-restore 'After Backup' && pass "a Customer is added after the Backup" || fail "a Customer is added after the Backup"

step "Restore, through the file picker"
adb push "$OUT/backup.mhizha" "/sdcard/Download/$PICKED" >/dev/null 2>&1 || fail "put the Backup in Downloads"
# Android 10 lists a pushed file once it is scanned; later versions list it at once.
adb shell am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d "file:///sdcard/Download/$PICKED" >/dev/null 2>&1
sleep 3
tap Settings || fail "open Settings for Restore"
scroll_to_tap 'Restore from a backup, [^"]*' || fail "open Restore"
wait_for 'Type RESTORE to go on' || fail "Restore asks for RESTORE"
tap_field 'Type RESTORE to go on' && adb shell input text 'RESTORE' || fail "type RESTORE"
hide_keyboard
tap 'Go on' || fail "tap Go on"
wait_for 'Pick the backup file' && tap 'Pick the backup file' || fail "tap Pick the backup file"
if pick_file "$PICKED"; then pass "the file picker finds the Backup in Downloads"; else fail "the file picker finds the Backup in Downloads"; fi
capture restore-picked
if wait_for 'Open the backup'; then pass "Restore asks for the password of the picked file"; else fail "Restore asks for the password of the picked file"; save_log restore; fi
tap_field 'Backup password' && adb shell input text "$PASSWORD" || fail "type the backup password"
hide_keyboard
tap 'Open the backup' || fail "tap Open the backup"
# The password check is slow on purpose; allow two waits.
if wait_for 'In the backup' || wait_for 'In the backup'; then pass "the Backup opens with its password"; else fail "the Backup opens with its password"; save_log restore-open; fi
capture restore-preview
has restore-preview 'Demo Building Services' && has restore-preview 'Backup made' &&
  pass "Restore shows whose Backup it is and when it was made" || fail "Restore shows whose Backup it is and when it was made"
to_end
tap 'Replace my records and restore' || fail "tap Replace my records and restore"
if wait_for 'content-desc="Customers"' && wait_for 'content-desc="Settings"'; then pass "Restore ends on the app with the restored records"; else
  fail "Restore ends on the app with the restored records"; save_log restore-done; fi
capture restored-home

tap Customers && capture restored-customers || fail "open Customers after the Restore"
has restored-customers 'Test Customer' && pass "the restored records hold the Customer" || fail "the restored records hold the Customer"
has restored-customers 'After Backup' && fail "the Customer added after the Backup is gone" || pass "the Customer added after the Backup is gone"
tap Documents && capture restored-documents || fail "open Documents after the Restore"
for d in QUO-0001 INV-0001 REC-0001; do
  has restored-documents "$d" && pass "the restored records hold $d" || fail "the restored records hold $d"
done
tap 'INV-0001, [^"]*' || fail "open the restored INV-0001"
wait_for 'Paid · US\$100\.00' && pass "the restored INV-0001 is Paid" || fail "the restored INV-0001 is Paid"
wait_for 'text="Share PDF"' && pass "the restored INV-0001 offers its PDF" || fail "the restored INV-0001 offers its PDF"
capture restored-invoice
if private_file 'files/pdfs/*/INV-0001.pdf' "$OUT/INV-0001-restored.pdf"; then
  pdf_opens "$OUT/INV-0001-restored.pdf" "the restored INV-0001.pdf"
  cmp -s "$OUT/INV-0001.pdf" "$OUT/INV-0001-restored.pdf" && pass "the restored PDF is the one made at issue" || fail "the restored PDF is the one made at issue"
else
  fail "the restored INV-0001.pdf is in the app"
fi

# --- Crashes ---
note ""
save_log app
adb logcat -d -b crash > "$OUT/crash-logcat.txt" 2>/dev/null
# Android 10's WebView reports file-descriptor warnings as tombstones with
# signal 35 and carries on; only a Java crash or another signal is a crash.
if grep -B1 -A8 -E "Process: $PKG|>>> $PKG <<<" "$OUT/crash-logcat.txt" | grep -E 'FATAL EXCEPTION|signal [0-9]+' | grep -qv 'signal 35 '; then
  fail "no crash"; else pass "no crash"; fi

[ -n "${GITHUB_STEP_SUMMARY:-}" ] && cat "$SUMMARY" >> "$GITHUB_STEP_SUMMARY"
exit $FAILED
