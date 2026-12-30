#!/usr/bin/env bash
# The smoke run (spec section 14): on a new install of the `.test` APK, with
# adb alone, the main flow end to end. The quick start, a Customer and their
# first Invoice (its PDF made, readable and shared), a Payment with its
# Receipt, a Quotation marked Accepted and turned into an Invoice, a Backup
# through the Share menu,
# then a Restore of that Backup through the phone's file picker, which brings
# back the records and the PDF and drops a Customer added after the Backup.
#
# Needs a Google APIs emulator image: the Backup file and the PDF live in the
# app's private storage, and only those images let `su` read them. The Backup
# is pulled while the app asks "Did you save the backup somewhere safe?" (it
# deletes its copy on the answer) and pushed to Downloads for the picker.
#
# The first Invoice is the shortest way there from a new install, and every
# field typed on the way is counted: at most 4 from Home, the quick start's
# fields reported apart (spec: Testing Decisions; owner, 2026-12-10). After
# the Restore, Your profile still holds the signature drawn at the first Issue.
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
# shellcheck source=scripts/ci/adb-lib.sh
source "$(dirname "$0")/adb-lib.sh"

step() { note ""; note "## $1"; }

# --- Screen helpers only the smoke run uses (the shared ones are in adb-lib.sh) ---

# scroll_to_tap <pattern>: tap it, scrolling down a little at a time until it shows.
scroll_to_tap() {
  for _ in 1 2 3 4 5; do
    tap_once "$1" && return 0
    adb shell input swipe 360 1000 360 500 300
    sleep 1
  done
  return 1
}

# enter <field label, a grep -E pattern> <text>: type into a field and count it.
# Every field typed from the new install to the shared Invoice goes through
# here, so the run holds the fast start to its promise of at most 4 from Home.
TYPED=0
TYPED_LIST=''
enter() {
  type_into "$1" "$2" || { tap_first_field && sleep 1 && adb shell input text "$2"; } || return 1
  TYPED=$((TYPED + 1)); TYPED_LIST="$TYPED_LIST $(echo "$1" | tr -d '\\');"
  hide_keyboard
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
    tap_once "$1" && return 0
    tap_once 'Show roots' && sleep 2 && tap 'Downloads' && sleep 3
    tap_once "$1" && return 0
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

step "quick start"
if wait_for 'Less paperwork. More building.'; then pass "a new install opens on Welcome"; else fail "a new install opens on Welcome"; capture setup-first; fi
tap Continue || fail "tap Continue"
wait_for 'Your name and number' && pass "Continue asks for your name and number" || fail "Continue asks for your name and number"
enter 'Your name' 'Demo%sBuilder' || fail "type your name"
enter 'Phone' '0770000000' || fail "type your phone"
# A tag is picked, not typed, so it is not counted.
tap 'Tag Phone' && wait_for 'Tag this number' && tap Mobile && tap Done || fail "tag the phone Mobile"
capture setup-you
has setup-you 'Mobile, change the tag of Phone' && pass "the phone is tagged Mobile" || fail "the phone is tagged Mobile"
tap Next || fail "tap Next"
wait_for 'Bring back your Customers' && pass "Restore from backup is offered" || fail "Restore from backup is offered"
tap Skip || fail "tap Skip"
if wait_for 'Finish setting up'; then pass "the quick start ends on Home, with Finish setting up"; else fail "the quick start ends on Home, with Finish setting up"; fi
tap 'Hide Finish setting up' || fail "hide Finish setting up"
if wait_for 'Welcome to Mhizha'; then pass "Hide leaves Home as it was"; else fail "Hide leaves Home as it was"; fi
capture home
# The promise counts from Home (owner, 2026-12-10); the quick start's fields are reported apart.
SETUP_TYPED=$TYPED; TYPED=0; TYPED_LIST=''

# The shortest way to a first Invoice: the Customer, then New Invoice from
# them, which asks what the work is (they have no Job yet), then one line,
# whose Description starts as that work: only its price is typed.
step "Customer and the first Invoice"
tap Customers && tap 'Add a Customer' || fail "open New Customer"
wait_for 'Fill in from phone contacts' || fail "New Customer opens"
enter Name 'Test%sCustomer' || fail "type the Customer's name"
enter 'Phone' '0771234567' || fail "type the phone"
to_end
tap 'Save Customer' || fail "save the Customer"
wait_for 'Call Test Customer on 0771234567' && capture customer && pass "the Customer is saved" || fail "the Customer is saved"
scroll_to_tap 'New Invoice' || fail "tap New Invoice"
wait_for 'What is the work' && pass "the first Invoice asks what the work is" || fail "the first Invoice asks what the work is"
enter 'What is the work\?' 'Kitchen%srewiring' || fail "type the work"
tap Next || fail "tap Next to the lines"
wait_for 'What are you charging for?' || fail "the Invoice asks for its lines"
tap 'Type a line' || fail "open Type a line"
wait_for 'Add a line' && capture invoice-line-start || fail "the line opens"
has invoice-line-start 'text="Kitchen rewiring"' && pass "the first line starts as the Job's work" ||
  fail "the first line starts as the Job's work"
enter 'Unit price \(US\$\)' '100' || fail "type the price"
tap 'Add line' || fail "add the line"
wait_for 'Kitchen rewiring, 1' && pass "the line is added as the Job's work" || fail "the line is added as the Job's work"
tap Next || fail "tap Next to check the Invoice"
wait_for 'Check and issue' && to_end || fail "the Invoice's check step opens"
tap 'Issue INV-0001' && sleep 1 && tap 'Issue INV-0001' || fail "issue INV-0001"
# Setup skipped the signature, so the first Issue asks for it, then issues.
sign_at_first_issue invoice-signature && pass "the first Issue asks for the signature" || fail "the first Issue asks for the signature"
wait_for 'Unpaid · US\$100\.00' && pass "the Invoice is issued as INV-0001, Unpaid" || fail "the Invoice is issued as INV-0001, Unpaid"
capture invoice

step "PDF of the Invoice"
if wait_for 'text="Share PDF"'; then pass "the PDF is made at issue"; else fail "the PDF is made at issue"; save_log pdf; fi
if private_file 'files/pdfs/*/INV-0001.pdf' "$OUT/INV-0001.pdf"; then pdf_opens "$OUT/INV-0001.pdf" "INV-0001.pdf"; else fail "INV-0001.pdf is kept in the app"; fi
tap 'Share PDF' && sleep 3 && capture invoice-share || fail "tap Share PDF"
has invoice-share 'android:id/(chooser|resolver)|com.android.intentresolver|Share INV-0001' &&
  pass "Share PDF opens the Share menu" || fail "Share PDF opens the Share menu"
# The promise of the quick start (spec: Testing Decisions): a hard check.
note "  (typed in the quick start: $SETUP_TYPED fields; from Home to the shared Invoice: $TYPED fields:$TYPED_LIST)"
[ "$TYPED" -le 4 ] && pass "from Home, a shared Invoice PDF takes at most 4 typed fields ($TYPED)" ||
  fail "from Home, a shared Invoice PDF takes at most 4 typed fields ($TYPED typed)"
adb shell input keyevent KEYCODE_BACK
wait_for 'Unpaid · US\$100\.00' || fail "back from the Share menu"

step "Payment, with its Receipt"
tap 'Record Payment' || fail "tap Record Payment"
wait_for 'Pays INV-0001' || fail "Record Payment opens on Pays INV-0001"
# From the Invoice, what is left to pay on it is filled in: nothing to type.
capture payment
has payment 'text="100\.00"' && pass "what is left to pay is filled in" || fail "what is left to pay is filled in"
tap 'Check Payment' && wait_for 'Save and issue Receipt' || fail "check the Payment"
tap 'Save and issue Receipt' || fail "save the Payment"
wait_for 'Received · US\$100\.00' && pass "the Payment is saved with REC-0001" || fail "the Payment is saved with REC-0001"
if wait_for 'text="Share PDF"' || wait_for 'text="Share PDF"'; then pass "the Receipt PDF is made"; else fail "the Receipt PDF is made"; save_log receipt; fi
capture receipt
adb shell input keyevent KEYCODE_BACK
wait_for 'Paid · US\$100\.00' && pass "the Invoice is Paid" || fail "the Invoice is Paid"
capture invoice-paid
back_until 'content-desc="Settings"' 5 || fail "back to the tabs"

step "Quotation, Accepted"
tap Home
tap 'New Quotation, Invoice, Payment or Customer' && tap 'Quotation, Offer a price for a Job' || fail "New offers a Quotation"
wait_for 'Who is it for?' && tap 'Test Customer' || fail "pick the Quotation's Customer"
# One open Job: it is chosen and the Job step is skipped.
wait_for 'What are you quoting for?' || fail "the Quotation asks for its lines"
tap 'Type a line' || fail "open Type a line"
type_into Description 'Wiring' || fail "type the line"
hide_keyboard
type_into 'Unit price \(US\$\)' '100' || fail "type the price"
hide_keyboard
tap 'Add line' || fail "add the line"
tap Next || fail "tap Next to check the Quotation"
wait_for 'Valid until' && to_end || fail "the Quotation's check step opens"
tap 'Issue QUO-0001' && sleep 1 && tap 'Issue QUO-0001' || fail "issue QUO-0001"
wait_for 'Issued · US\$100\.00' && pass "the Quotation is issued as QUO-0001, signed already" || fail "the Quotation is issued as QUO-0001, signed already"
capture quotation
tap 'Mark Accepted' && sleep 1 && tap 'Mark Accepted' || fail "mark it Accepted"
wait_for 'Accepted · US\$100\.00' && pass "the Quotation is Accepted" || fail "the Quotation is Accepted"

step "Invoice, from the Quotation"
tap 'Make an Invoice' || fail "tap Make an Invoice"
# It opens at the check step, its lines filled in; a small scroll brings them into view.
wait_for 'Check and issue' && pass "the Invoice opens at the check step" || fail "the Invoice opens at the check step"
adb shell input swipe 360 900 360 600 300
capture invoice-lines
has invoice-lines 'Wiring' && pass "the Invoice copies the Quotation's lines" || fail "the Invoice copies the Quotation's lines"
to_end
tap 'Issue INV-0002' && sleep 1 && tap 'Issue INV-0002' || fail "issue INV-0002"
wait_for 'Unpaid · US\$100\.00' && pass "the Invoice is issued as INV-0002, Unpaid" || fail "the Invoice is issued as INV-0002, Unpaid"
capture invoice-2
back_until 'content-desc="Settings"' 5 || fail "back to the tabs"

step "Backup"
tap Settings || fail "open Settings"
scroll_to_tap 'Back up, [^"]*' || fail "open Back up"
wait_for 'Backup password' || fail "Back up asks for a password"
type_into 'Backup password' "$PASSWORD" || fail "type the backup password"
type_into 'Type it again' "$PASSWORD" || fail "type it again"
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
type_into Name 'After%sBackup' || fail "type the second Customer's name"
type_into 'Phone' '0779876543' || fail "type the second Customer's phone"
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
tap 'Confirm RESTORE' || fail "tap Confirm RESTORE"
wait_for 'Pick the backup file' && tap 'Pick the backup file' || fail "tap Pick the backup file"
if pick_file "$PICKED"; then pass "the file picker finds the Backup in Downloads"; else fail "the file picker finds the Backup in Downloads"; fi
capture restore-picked
if wait_for 'Open the backup'; then pass "Restore asks for the password of the picked file"; else fail "Restore asks for the password of the picked file"; save_log restore; fi
type_into 'Backup password' "$PASSWORD" || fail "type the backup password"
hide_keyboard
tap 'Open the backup' || fail "tap Open the backup"
# The password check is slow on purpose; allow two waits.
if wait_for 'In the backup' || wait_for 'In the backup'; then pass "the Backup opens with its password"; else fail "the Backup opens with its password"; save_log restore-open; fi
capture restore-preview
has restore-preview 'Demo Builder' && has restore-preview 'Backup made' &&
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
for d in QUO-0001 INV-0001 INV-0002 REC-0001; do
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
# The signature drawn at the first Issue comes back with the records.
back_until 'content-desc="Settings"' 3
tap Settings && tap 'Demo Builder' || fail "open Your profile after the Restore"
wait_for 'Position' && to_end && capture restored-profile || fail "Your profile opens after the Restore"
has restored-profile 'content-desc="Your signature"' && pass "the restored records keep Your signature" ||
  fail "the restored records keep Your signature"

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
