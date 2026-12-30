#!/usr/bin/env bash
# Installs the `.test` APK on a running emulator, checks it opens on Home with
# the shell in place, in light and dark, walks the quick start from a new
# install (tagging the phone, a tag the Invoice's page then prints), checks the
# Finish setting up card and hides it, opens Settings in
# its five groups, Your business's pages and the Price list, adds a Customer with a Job
# and marks it Done, issues an Invoice step by step (drawing the signature the
# first Issue asks for), records a part-payment
# with its Receipt, opens Payment methods, issues a Quotation, takes a Deposit
# on it and turns it into an Invoice that applies it (opening How this works
# and coming back to what was typed), keeps an overpayment as
# Credit and refunds it as REF-0001, adds an Opening balance from the
# Customer, sets a follow-up date (asking to notify on Android 13 and later),
# cancels and replaces an Invoice, writes off the Opening balance,
# makes a Backup (password, Share menu, Did you save it?), opens Restore from the
# quick start and from Settings (RESTORE typed), opens the problem report,
# Updates and Help, and the failed-check banner, shows the problem screen, runs
# the database checks on the real expo-sqlite, times Home, Documents and
# recording a Payment over the large sample, and screenshots every screen for
# the UI review. Usage: launch-check.sh <apk> <results folder>
# Exits non-zero if any check fails; summary.md says which.
set -uo pipefail

APK="$1"
OUT="$2"
PKG=io.github.tamukamasvingise.mhizha.test
mkdir -p "$OUT"
SUMMARY="$OUT/summary.md"
FAILED=0
# shellcheck source=scripts/ci/adb-lib.sh
source "$(dirname "$0")/adb-lib.sh"

# in_night yes|no: the phone says its dark theme is on (yes) or off (no).
in_night() { timeout 10 adb shell cmd uimode night | grep -q "Night mode: $1"; }

# restart_phone: restart the emulator and wait until it is up again. For a
# moment after `adb reboot` the old system still answers, "boot completed"
# included, so wait for a new boot ID. Gives up (returns 1) after 120 tries:
# about 4 minutes, 14 if every adb call hangs.
restart_phone() {
  local id=/proc/sys/kernel/random/boot_id before state
  before=$(timeout 10 adb shell cat "$id" | tr -d '\r')
  timeout 30 adb reboot
  for _ in $(seq 1 120); do
    sleep 2
    # The boot ID, a space, then 1 once Android is up.
    state=$(timeout 5 adb shell "cat $id; getprop sys.boot_completed" 2>/dev/null | tr -d '\r' | tr '\n' ' ')
    case "$state" in
      "$before "*) ;;
      *' 1 ')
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
    restart_phone || note "  ($1: the phone was not up again in time)"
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
  rgb=$(python3 -I "$(dirname "$0")/pixel.py" "$OUT/$1.png" 360 640 2>/dev/null)
  r=${rgb%% *}
  if [ -z "$r" ]; then fail "$2: page colour readable"; return; fi
  if [ "$2" = dark ] && [ "$r" -lt 64 ]; then pass "$2: page is dark ($rgb)";
  elif [ "$2" = light ] && [ "$r" -gt 192 ]; then pass "$2: page is light ($rgb)";
  else fail "$2: page colour follows the phone (got $rgb)"; fi
}

# scroll_to_tap <pattern>: Settings is longer than the screen; scroll down until the row shows, then tap it.
scroll_to_tap() {
  for _ in 1 2 3 4 5; do
    tap_once "$1" && return 0
    adb shell input swipe 360 1000 360 500 300
    sleep 1
  done
  return 1
}

# walk_setup <mode>: a new install opens on the quick start: Welcome, your name
# and number, Restore from backup, then Home. The emulator has no screen lock,
# so the App lock is not offered.
walk_setup() {
  local m="$1"
  if wait_for 'Less paperwork. More building.'; then pass "$m: a new install opens on Welcome"; else fail "$m: a new install opens on Welcome"; return; fi
  capture "$m-welcome"
  has "$m-welcome" 'text="Welcome to Mhizha"' && has "$m-welcome" 'text="Continue"' &&
    pass "$m: Welcome says what Mhizha is, with Continue" || fail "$m: Welcome says what Mhizha is, with Continue"
  tap Continue || { fail "$m: tap Continue"; return; }
  wait_for 'Your name and number' && pass "$m: Continue asks for your name and number" || fail "$m: Continue asks for your name and number"
  hide_keyboard
  tap Next
  capture "$m-you-missing"
  has "$m-you-missing" 'Enter your name' && has "$m-you-missing" 'Enter your phone number' &&
    pass "$m: your name and phone are both needed" || fail "$m: your name and phone are both needed"
  # A busy emulator now and then drops the tap or the typing; try again until each is in.
  for _ in 1 2 3; do
    tap_field 'Your name' && sleep 1 && adb shell input text 'Demo%sBuilder'
    hide_keyboard
    capture "$m-you"
    has "$m-you" 'Demo Builder' && break
  done
  for _ in 1 2 3; do
    tap_field 'Phone' && sleep 1 && adb shell input text '0770000000'
    hide_keyboard
    capture "$m-you"
    has "$m-you" '0770000000' && break
  done
  # Tag the number: the Business takes it, and the Invoice prints it (checked at the preview).
  tap 'Tag Phone' && wait_for 'Tag this number' && capture "$m-you-tag" || fail "$m: the Tag chip opens Tag this number"
  tap Mobile && tap Done || fail "$m: tag the phone Mobile"
  wait_for 'Mobile, change the tag of Phone' && pass "$m: the phone is tagged Mobile" || fail "$m: the phone is tagged Mobile"
  has "$m-you" 'Enter your name|Enter your phone number' && fail "$m: the errors clear once the name and phone are typed" ||
    pass "$m: the errors clear once the name and phone are typed"
  tap Next || { fail "$m: tap Next"; return; }
  wait_for 'Bring back your Customers' && pass "$m: Restore from backup is offered next" || fail "$m: Restore from backup is offered next"
  capture "$m-restore-offer"
  has "$m-restore-offer" 'text="Restore"' && has "$m-restore-offer" 'text="Skip"' &&
    pass "$m: Restore from backup offers Restore and Skip" || fail "$m: Restore from backup offers Restore and Skip"
  # Restore asks for the file straight away (only a name to replace); Back returns.
  tap Restore && wait_for 'Pick the backup file' && capture "$m-restore-first" || fail "$m: open Restore from the quick start"
  has "$m-restore-first" 'text="Pick the backup file"' && ! has "$m-restore-first" 'Type RESTORE' &&
    pass "$m: Restore from the quick start asks for the backup file" || fail "$m: Restore from the quick start asks for the backup file"
  back_until 'text="Skip"' 2 || fail "$m: back from Restore to Restore from backup"
  tap Skip || fail "$m: tap Skip"
}

echo "# Launch check" > "$SUMMARY"
note ""
note "Emulator: Android $(adb shell getprop ro.build.version.release | tr -d '\r'), API $(adb shell getprop ro.build.version.sdk | tr -d '\r'), $(adb shell wm size | tr -d '\r' | sed 's/Physical size: //'), $(adb shell grep MemTotal /proc/meminfo | tr -d '\r' | tr -s ' ')"
note "APK: $(ls -l "$APK" | awk '{printf "%.1f MB", $5/1048576}')"
note ""

adb uninstall "$PKG" >/dev/null 2>&1 || true
if INSTALL=$(adb install "$APK" 2>&1); then pass "installs"; else fail "installs: $INSTALL"; fi

# On the 2 GB emulator Google Play services runs out of memory and restarts
# over and over, until the system itself dies mid-check. Mhizha does not use it,
# so it is switched off there; the check stays about Mhizha.
MEM_KB=$(adb shell grep MemTotal /proc/meminfo | tr -d '\r' | tr -s ' ' | cut -d' ' -f2)
if [ "${MEM_KB:-0}" -lt 3000000 ]; then
  for p in com.google.android.gms com.android.vending; do
    note "  (switch off $p: $(adb shell pm disable-user --user 0 $p 2>&1 | tr -d '\r'))"
  done
fi

for mode in light dark; do
  set_night "$mode"
  # Each mode starts as a new install, so setup is checked in light and dark.
  adb shell pm clear "$PKG" >/dev/null 2>&1
  launch
  walk_setup "$mode"
  # Home opens with the Finish setting up card: four items, each opening only
  # its own page. Hide takes it away for good, leaving Home as before.
  if wait_for 'Finish setting up'; then pass "$mode: Home opens with Finish setting up"; else fail "$mode: Home opens with Finish setting up"; fi
  capture "$mode-home-card"
  has "$mode-home-card" 'content-desc="Set up your Business"' && has "$mode-home-card" 'content-desc="Your profile"' &&
    has "$mode-home-card" 'content-desc="Logo and colours"' && has "$mode-home-card" 'content-desc="How Customers pay you"' &&
    pass "$mode: the card lists what is left to set up" || fail "$mode: the card lists what is left to set up"
  tap 'Set up your Business' && wait_for 'Street address' && capture "$mode-card-business" || fail "$mode: open Set up your Business from the card"
  has "$mode-card-business" 'text="Set up your Business"' && has "$mode-card-business" 'Town or city' && ! has "$mode-card-business" 'Brand colour' &&
    pass "$mode: Set up your Business opens only its own page" || fail "$mode: Set up your Business opens only its own page"
  # The Suburb suggests its Town from the built-in list; a pick fills Town or city.
  type_into 'Suburb' 'Greend' || fail "$mode: type a Suburb"
  if wait_for 'Greendale, Harare'; then
    capture "$mode-suburb-suggested"
    pass "$mode: a Suburb suggests its Town"
    hide_keyboard
    tap 'Greendale, Harare' && sleep 1 && capture "$mode-suburb-picked" || fail "$mode: pick the suggestion"
    has "$mode-suburb-picked" 'text="Harare"' && pass "$mode: the pick fills Town or city" || fail "$mode: the pick fills Town or city"
  else fail "$mode: a Suburb suggests its Town"; hide_keyboard; fi
  # The form has changed, so Back asks before throwing the changes away.
  hide_keyboard
  adb shell input keyevent KEYCODE_BACK
  wait_for 'Discard your changes' && capture "$mode-discard-asked" && pass "$mode: Back on a changed form asks Discard your changes?" ||
    fail "$mode: Back on a changed form asks Discard your changes?"
  tap 'Discard changes' && wait_for 'Finish setting up' || fail "$mode: back from Set up your Business to Home"
  tap 'Hide Finish setting up' || fail "$mode: tap Hide"
  if wait_for 'Welcome to Mhizha'; then pass "$mode: opens on Home"; else fail "$mode: opens on Home (no 'Welcome to Mhizha' within 90 s)"; fi
  capture "$mode-home"
  page_is "$mode-home" "$mode"
  has "$mode-home" 'Finish setting up' && fail "$mode: Hide takes the card away" || pass "$mode: Hide takes the card away"
  has "$mode-home" 'content-desc="Home"[^>]*selected="true"|selected="true"[^>]*content-desc="Home"' &&
    pass "$mode: Home tab is the current tab" || fail "$mode: Home tab is the current tab"
  for t in Customers Documents Money; do
    has "$mode-home" "content-desc=\"$t\"" && pass "$mode: $t tab is there" || fail "$mode: $t tab is there"
  done
  has "$mode-home" 'content-desc="Settings"' && pass "$mode: Settings gear is there" || fail "$mode: Settings gear is there"
  has "$mode-home" 'content-desc="New Quotation, Invoice, Payment or Customer"' &&
    pass "$mode: New button is there" || fail "$mode: New button is there"

  # Screens for the UI review.
  for t in Customers Documents Money; do
    tap "$t" && capture "$mode-$(echo "$t" | tr 'A-Z' 'a-z')" || fail "$mode: tap $t"
  done
  # New offers what fits its tab: a Customer on Customers, nothing on Money.
  has "$mode-customers" 'content-desc="New Customer"' && pass "$mode: New on Customers offers a Customer" || fail "$mode: New on Customers offers a Customer"
  has "$mode-money" 'content-desc="New ' && fail "$mode: Money has no New button" || pass "$mode: Money has no New button"
  has "$mode-money" 'No money recorded yet' && pass "$mode: Money says what will show there" || fail "$mode: Money says what will show there"
  tap Home && tap 'New Quotation, Invoice, Payment or Customer' && capture "$mode-new" || fail "$mode: open New"
  has "$mode-new" 'Make something new' && pass "$mode: New opens its sheet" || fail "$mode: New opens its sheet"
  adb shell input keyevent KEYCODE_BACK
  tap Settings && capture "$mode-settings" || fail "$mode: open Settings"
  has "$mode-settings" 'text="Settings"' && pass "$mode: Settings opens" || fail "$mode: Settings opens"
  has "$mode-settings" "text=\"Demo Builder\"" && pass "$mode: Settings shows the business" || fail "$mode: Settings shows the business"
  has "$mode-settings" 'text="You"' && has "$mode-settings" 'text="Your business"' && has "$mode-settings" 'text="Documents"' &&
    pass "$mode: Settings is grouped as You, Your business, Documents and on" || fail "$mode: Settings is grouped as You, Your business, Documents and on"
  has "$mode-settings" 'Not finished: Business details' && pass "$mode: with the card hidden, Settings says what is not finished" ||
    fail "$mode: with the card hidden, Settings says what is not finished"
  tap "Document numbers" && capture "$mode-settings-numbers" || fail "$mode: open Document numbers"
  has "$mode-settings-numbers" "First Invoice number" && pass "$mode: Document numbers open from Settings" || fail "$mode: Document numbers open from Settings"
  adb shell input keyevent KEYCODE_BACK
  tap 'Contact and address' && capture "$mode-settings-contact" || fail "$mode: open Contact and address"
  has "$mode-settings-contact" 'Street address' && has "$mode-settings-contact" 'Town or city' &&
    pass "$mode: Contact and address opens from Settings" || fail "$mode: Contact and address opens from Settings"
  back_until 'text="Your business"' 2 || fail "$mode: back from Contact and address to Settings"
  tap 'Name and logo' && capture "$mode-settings-business" || fail "$mode: open Name and logo"
  has "$mode-settings-business" 'text="Business name"' && pass "$mode: Your business opens from Settings" || fail "$mode: Your business opens from Settings"
  to_end && tap Save && capture "$mode-settings-saved" || fail "$mode: save Your business"
  has "$mode-settings-saved" '✓ Saved' && pass "$mode: Save says it is saved" || fail "$mode: Save says it is saved"
  back_until 'text="Your business"' 2 || fail "$mode: back from Name and logo to Settings"
  scroll_to_tap 'Price list, No items yet' && capture "$mode-prices" || fail "$mode: open the Price list"
  has "$mode-prices" 'No items yet' && pass "$mode: Price list opens, empty" || fail "$mode: Price list opens, empty"
  tap 'Add an item' && capture "$mode-price-add" || fail "$mode: open Add an item"
  tap 'Add to Price list' && capture "$mode-price-add-errors" || fail "$mode: tap Add to Price list"
  has "$mode-price-add-errors" "Enter the item's name" &&
    pass "$mode: an item with no name is refused, saying why" || fail "$mode: an item with no name is refused, saying why"
  # One item: listed with its price, and tapping it opens the change or delete sheet.
  type_into Name 'Labour' || fail "$mode: type the item's name"
  hide_keyboard
  type_into 'Unit price \(US\$\)' '45' || fail "$mode: type the item's price"
  hide_keyboard
  # The Unit sits behind More details, a second page of the item's sheet.
  open_more 'More details[^"]*' 'content-desc="Unit"' || fail "$mode: open the item's More details"
  type_into 'Unit' 'day' || fail "$mode: type the item's unit"
  hide_keyboard
  tap Done || fail "$mode: back from the item's More details"
  capture "$mode-price-more"
  has "$mode-price-more" 'More details. Per day' && pass "$mode: More details sums up the Unit" || fail "$mode: More details sums up the Unit"
  tap 'Add to Price list' && capture "$mode-prices-item" || fail "$mode: add the item"
  has "$mode-prices-item" 'Labour, US\$45\.00 per day' && pass "$mode: the Price list shows the item and its price" ||
    fail "$mode: the Price list shows the item and its price"
  tap 'Labour, US\$45\.00 per day' && capture "$mode-price-sheet" || fail "$mode: open the item"
  has "$mode-price-sheet" 'text="Change item"' && has "$mode-price-sheet" 'text="Delete item"' &&
    pass "$mode: an item opens to change or delete it" || fail "$mode: an item opens to change or delete it"
  # Back closes the keyboard (if it is up), then the sheet, then the Price list.
  back_until 'text="Your business"' 4
  capture "$mode-settings-again"
  has "$mode-settings-again" 'text="Your business"' &&
    pass "$mode: back from the Price list returns to Settings" || fail "$mode: back from the Price list returns to Settings"
  scroll_to_tap 'Payment methods, [^"]*' && capture "$mode-settings-methods" || fail "$mode: open Payment methods"
  has "$mode-settings-methods" 'Switch off the ways you(&apos;|.)re never paid' && has "$mode-settings-methods" 'text="InnBucks"' &&
    pass "$mode: Payment methods open from Settings" || fail "$mode: Payment methods open from Settings"
  back_until 'text="Your business"' 2 || fail "$mode: back from Payment methods to Settings"
  adb shell input keyevent KEYCODE_BACK
  capture "$mode-back"
  has "$mode-back" 'Welcome to Mhizha' && pass "$mode: back from Settings returns Home" || fail "$mode: back from Settings returns Home"

  # Customers, Sites and Jobs. Each mode starts from a new install (above), so
  # each adds its own Customer and Job.
  tap Customers
  capture "$mode-customers-empty"
  has "$mode-customers-empty" 'No Customers yet' && pass "$mode: Customers tab says how to add one" || fail "$mode: Customers tab says how to add one"
  tap 'Add a Customer' && capture "$mode-customer-form" || fail "$mode: open New Customer"
  has "$mode-customer-form" 'Fill in from phone contacts' && pass "$mode: New Customer offers the phone contacts" || fail "$mode: New Customer offers the phone contacts"
  has "$mode-customer-form" 'content-desc="More details. Company, WhatsApp, email, address, tax number, first Site, note"' &&
    pass "$mode: New Customer keeps the rest behind More details" || fail "$mode: New Customer keeps the rest behind More details"
  has "$mode-customer-form" 'content-desc="Tag Phone"' && has "$mode-customer-form" 'Add another number' &&
    pass "$mode: the Phone field has a Tag and Add another number" || fail "$mode: the Phone field has a Tag and Add another number"
  to_end
  tap 'Save Customer' && capture "$mode-customer-form-errors" || fail "$mode: tap Save Customer"
  # A phone is optional for a Customer (ticket 04), so only the name is asked for.
  has "$mode-customer-form-errors" "Enter the Customer's name" && ! has "$mode-customer-form-errors" 'Enter a phone number' &&
    pass "$mode: a Customer with no name is refused, saying why; no phone is fine" || fail "$mode: a Customer with no name is refused, saying why; no phone is fine"
  adb shell input swipe 360 250 360 1100 200; adb shell input swipe 360 250 360 1100 200
  type_into Name 'Test%sCustomer' || fail "$mode: type a name"
  type_into 'Phone' '0771234567' || fail "$mode: type a phone"
  hide_keyboard
  to_end
  capture "$mode-customer-typed"
  tap 'Save Customer' && sleep 1 || fail "$mode: save the Customer"
  # Saving a new Customer opens it.
  capture "$mode-customer-saved"
  has "$mode-customer-saved" 'content-desc="Call Test Customer on 0771234567"' &&
    pass "$mode: saving a new Customer opens it" || fail "$mode: saving a new Customer opens it"
  adb shell input keyevent KEYCODE_BACK
  tap Customers
  capture "$mode-customers"
  has "$mode-customers" 'Test Customer' && pass "$mode: the Customer is listed" || fail "$mode: the Customer is listed"
  tap 'Test Customer, Main site[^"]*' && capture "$mode-customer" || fail "$mode: open the Customer"
  has "$mode-customer" 'content-desc="Call Test Customer on 0771234567"' && has "$mode-customer" 'content-desc="WhatsApp Test Customer on 0771234567"' &&
    pass "$mode: the Customer screen has Call and WhatsApp" || fail "$mode: the Customer screen has Call and WhatsApp"
  has "$mode-customer" 'content-desc="Call 0771234567"' && pass "$mode: each number has its own row to dial" || fail "$mode: each number has its own row to dial"

  # A follow-up date with a reminder (ticket 20). Tomorrow is picked when the
  # calendar shows it, so a reminder is scheduled; otherwise today. Android 13
  # and later have not been asked to notify yet (pm clear), so Mhizha says why
  # first, then Android asks; Android 10 allows notifications unasked.
  API=$(adb shell getprop ro.build.version.sdk | tr -d '\r')
  to_end
  tap 'Follow up on, [^"]*' || fail "$mode: open the follow-up calendar"
  sleep 2
  capture "$mode-follow-up-calendar"
  # Tomorrow by the phone's clock in the phone's time zone (not Harare on the
  # emulator), worked out with the runner's GNU date: the phone's toybox date
  # cannot.
  PHONE_TZ=$(adb shell getprop persist.sys.timezone | tr -d '\r')
  TOMORROW=$(TZ="${PHONE_TZ:-UTC}" date -d @$(( $(adb shell date +%s | tr -d '\r') + 86400 )) +'%-d %B %Y' 2>/dev/null)
  PICKED=today
  if [ -n "$TOMORROW" ] && [ "${TOMORROW%% *}" != 1 ]; then
    T_DAY=${TOMORROW%% *}; T_REST=${TOMORROW#* }
    tap_once "0?$T_DAY $T_REST|[A-Za-z]*,? ${T_REST% *} $T_DAY[^\"]*" && PICKED=tomorrow
  fi
  tap OK || fail "$mode: confirm the follow-up date"
  if [ "$API" -ge 33 ]; then
    if wait_for 'Allow reminders?'; then pass "$mode: the first reminder says why before Android asks"; else fail "$mode: the first reminder says why before Android asks"; fi
    capture "$mode-reminders-why"
    has "$mode-reminders-why" 'follow up a Customer' && pass "$mode: the reason is in plain words" || fail "$mode: the reason is in plain words"
    tap 'Allow reminders' || fail "$mode: tap Allow reminders"
    if wait_for 'permission_allow_button'; then pass "$mode: Android asks to allow notifications"; else fail "$mode: Android asks to allow notifications"; fi
    capture "$mode-reminders-android"
    tap 'Allow' || fail "$mode: allow notifications"
  else
    capture "$mode-follow-up-set"
    has "$mode-follow-up-set" 'Allow reminders\?' && fail "$mode: Android 10 allows notifications unasked" || pass "$mode: Android 10 allows notifications unasked"
  fi
  capture "$mode-follow-up"
  has "$mode-follow-up" 'Follow-up set for|reminds you at 8 that morning|Due now' && pass "$mode: the follow-up date is set" || fail "$mode: the follow-up date is set"
  adb shell dumpsys package "$PKG" | grep -q 'POST_NOTIFICATIONS: granted=true' || [ "$API" -lt 33 ] &&
    pass "$mode: notifications are allowed" || fail "$mode: notifications are allowed"
  if [ "$PICKED" = tomorrow ]; then
    adb shell dumpsys alarm | grep -q "$PKG" && pass "$mode: the follow-up reminder is scheduled with Android" || fail "$mode: the follow-up reminder is scheduled with Android"
  else
    note "- (follow-up for today: no reminder to schedule, tomorrow was not on the calendar)"
  fi
  to_top
  tap 'Add Job' && capture "$mode-job-form" || fail "$mode: open New Job"
  type_into 'What is the work\?' 'Kitchen%srewiring' || fail "$mode: type what the work is"
  hide_keyboard
  tap 'Add Job' || fail "$mode: add the Job"
  capture "$mode-job"
  has "$mode-job" 'Mark Job Done' && pass "$mode: the Job is Open" || fail "$mode: the Job is Open"
  tap 'Mark Job Done' && capture "$mode-job-done" || fail "$mode: open Mark Done"
  # Today by the phone's clock, worked out with the runner's GNU date (adb
  # drops the quotes, so the phone would run `date +%B %Y` with %Y as a second
  # argument). Unlike the calendar above, the date work finished is the
  # Business's day, in Harare (UTC+2 all year, src/dates.ts), whatever the
  # phone's time zone: from 22:00 UTC it is already tomorrow there.
  TODAY=$(TZ=CAT-2 date -d @"$(adb shell date +%s | tr -d '\r')" +'%-d %B %Y' 2>/dev/null)
  has "$mode-job-done" "Date the work finished, $TODAY" &&
    pass "$mode: Done asks for the date work finished, today by default" ||
    fail "$mode: Done asks for the date work finished, today by default (expected \"$TODAY\")"
  if [ "$mode" = light ]; then
    tap 'Mark Done' && capture "$mode-job-marked" || fail "$mode: mark Done"
    has "$mode-job-marked" 'Work finished' && pass "$mode: the Job is Done" || fail "$mode: the Job is Done"
    tap 'Open the Job again' || fail "$mode: open the Job again"
  fi
  # Back closes the sheet (dark), the Job, the Customer, then the tab goes Home.
  back_until 'Welcome to Mhizha' 5
  capture "$mode-customers-back"
  has "$mode-customers-back" 'Welcome to Mhizha' && pass "$mode: back closes the Job, the Customer, then goes Home" || fail "$mode: back closes the Job, the Customer, then goes Home"

  # An Invoice with no Quotation, step by step from New: who, which Job, the
  # lines, then check and issue with a 10% Discount. Home then shows what
  # Customers owe and the Documents tab lists it.
  tap 'New Quotation, Invoice, Payment or Customer' && tap 'Invoice, Invoice a Customer for a Job' || fail "$mode: New offers an Invoice"
  wait_for 'Who is it for?' && pass "$mode: New Invoice asks who it is for" || fail "$mode: New Invoice asks who it is for"
  capture "$mode-invoice-who"
  tap 'Test Customer' || fail "$mode: pick the Customer"
  # The Customer has one open Job, so it is chosen and the Job step is skipped.
  wait_for 'What are you charging for?' && pass "$mode: one open Job is chosen, then the lines" || fail "$mode: one open Job is chosen, then the lines"
  capture "$mode-invoice-lines-empty"
  has "$mode-invoice-lines-empty" 'Which Job\?' && fail "$mode: the Job step is skipped" || pass "$mode: the Job step is skipped"
  tap 'Type a line' || fail "$mode: open Type a line"
  # The first line's Description starts as the Job's work; only the price is typed.
  hide_keyboard
  type_into 'Unit price \(US\$\)' '45' || fail "$mode: type a price"
  hide_keyboard
  capture "$mode-invoice-line"
  has "$mode-invoice-line" 'text="Kitchen rewiring"' && pass "$mode: the first line starts as the Job's work" ||
    fail "$mode: the first line starts as the Job's work"
  tap 'Add line' || fail "$mode: add the line"
  to_end
  capture "$mode-invoice-lines"
  tap Next || fail "$mode: tap Next to Check and issue"
  wait_for 'Check and issue' && capture "$mode-invoice-check" || fail "$mode: Check and issue opens"
  has "$mode-invoice-check" 'Kitchen rewiring' && pass "$mode: Check and issue shows the Job chosen" || fail "$mode: Check and issue shows the Job chosen"
  # The Discount is behind More details, as an amount or a percentage (US$ | %).
  to_end
  capture "$mode-invoice-check-more"
  has "$mode-invoice-check-more" 'content-desc="More details. Due date, order No., Discount"' &&
    pass "$mode: Due date, Order No. and Discount are behind More details" || fail "$mode: Due date, Order No. and Discount are behind More details"
  open_more 'More details[^"]*' 'content-desc="Order No."' || fail "$mode: open the Invoice's More details"
  found=1
  for _ in 1 2 3; do tap_once '%' && { found=0; break; }; adb shell input swipe 360 1000 360 700 300; sleep 1; done
  [ $found -eq 0 ] || fail "$mode: pick a % Discount"
  type_into 'Discount in %' '10' || fail "$mode: type the Discount"
  hide_keyboard
  capture "$mode-invoice-check-discount"
  has "$mode-invoice-check-discount" '10% = US\$4\.50' && pass "$mode: the Discount shows as it is typed" || fail "$mode: the Discount shows as it is typed"
  tap Done || fail "$mode: back from the Invoice's More details"
  to_end
  capture "$mode-invoice-check-end"
  has "$mode-invoice-check-end" 'Total US\$40\.50' && pass "$mode: the Total is after the Discount" || fail "$mode: the Total is after the Discount"
  # The Draft preview: its pages marked DRAFT, with nothing to share.
  tap 'Preview the Invoice' || fail "$mode: tap Preview the Invoice"
  wait_for 'marked DRAFT' && pass "$mode: the Draft previews marked DRAFT" || fail "$mode: the Draft previews marked DRAFT"
  sleep 3
  capture "$mode-invoice-preview"
  has "$mode-invoice-preview" 'Share' && fail "$mode: the Draft preview offers no Share" || pass "$mode: the Draft preview offers no Share"
  # The preview is the page the PDF is printed from: the phone's tag is in front of its number.
  has "$mode-invoice-preview" 'text="Mobile 0770000000"' && pass "$mode: the Invoice prints the phone with its tag" ||
    fail "$mode: the Invoice prints the phone with its tag"
  adb shell input keyevent KEYCODE_BACK
  wait_for 'Check and issue' && to_end || fail "$mode: back from the preview to Check and issue"
  tap 'Issue INV-0001' || fail "$mode: tap Issue"
  capture "$mode-invoice-confirm"
  has "$mode-invoice-confirm" 'Number: INV-0001' && has "$mode-invoice-confirm" 'content-desc="Change the number INV-0001"' &&
    pass "$mode: the first Invoice offers its number to change" || fail "$mode: the first Invoice offers its number to change"
  tap 'Issue INV-0001' || fail "$mode: confirm Issue"
  # No signature is drawn yet (setup skipped it), so the first Issue asks for it, then issues.
  if sign_at_first_issue "$mode-invoice-signature"; then pass "$mode: the first Issue asks for the signature, then issues"; else
    fail "$mode: the first Issue asks for the signature, then issues"; fi
  # "Could not keep the signature" leaves the sheet open: log why, then try once more.
  capture "$mode-invoice-signed"
  if has "$mode-invoice-signed" 'could not keep the signature'; then
    fail "$mode: the signature is kept"
    PID=$(adb shell pidof "$PKG" | tr -d '
')
    [ -n "$PID" ] && adb logcat -d --pid="$PID" > "$OUT/$mode-signature-logcat.txt" 2>/dev/null
    note "  $(grep -h 'MHIZHA_SIGNATURE_ERROR' "$OUT/$mode-signature-logcat.txt" 2>/dev/null | head -3)"
    tap 'Save and issue' || true
  fi
  wait_for 'Unpaid · US\$40\.50' && pass "$mode: the Invoice is issued as INV-0001, Unpaid" || fail "$mode: the Invoice is issued as INV-0001, Unpaid"
  if wait_for 'text="Share PDF"'; then pass "$mode: the PDF is made at issue"; else
    fail "$mode: the PDF is made at issue"
    PID=$(adb shell pidof "$PKG" | tr -d '
')
    [ -n "$PID" ] && adb logcat -d --pid="$PID" > "$OUT/$mode-pdf-logcat.txt" 2>/dev/null
    note "  $(grep -h 'MHIZHA_PDF_ERROR' "$OUT/$mode-pdf-logcat.txt" 2>/dev/null | head -3)"
  fi
  capture "$mode-invoice"
  tap 'Share PDF' && sleep 3 && capture "$mode-invoice-share" || fail "$mode: tap Share PDF"
  has "$mode-invoice-share" 'android:id/(chooser|resolver)|com.android.intentresolver|Share INV-0001' &&
    pass "$mode: Share PDF opens the Share menu" || fail "$mode: Share PDF opens the Share menu"
  adb shell input keyevent KEYCODE_BACK
  wait_for 'Unpaid · US\$40\.50' || fail "$mode: back from the Share menu"

  # A part-payment from the Invoice: what is left to pay is filled in, a smaller
  # amount is typed over it, Check Payment, then
  # the Receipt is issued with its PDF and the Invoice is Part-paid.
  tap 'Record Payment' || fail "$mode: tap Record Payment"
  # One Invoice is owed, so the Payment names it instead of listing it; Change shows the list.
  wait_for 'Pays INV-0001' && capture "$mode-payment" && pass "$mode: Record Payment opens on Pays INV-0001" || fail "$mode: Record Payment opens on Pays INV-0001"
  has "$mode-payment" 'text="40\.50"' && pass "$mode: what is left to pay is filled in" || fail "$mode: what is left to pay is filled in"
  clear_field 'Amount received \(US\$\)' && type_into 'Amount received \(US\$\)' '20' || fail "$mode: type the amount received"
  hide_keyboard
  tap 'Change what this Payment pays' || fail "$mode: tap Change"
  wait_for 'What it pays, oldest first' || fail "$mode: Change lists what it pays"
  capture "$mode-payment-filled"
  has "$mode-payment-filled" 'INV-0001, [^"]*US\$20\.00 from this Payment' &&
    pass "$mode: the amount fills the ticked Invoice" || fail "$mode: the amount fills the ticked Invoice"
  tap 'Check Payment' || fail "$mode: tap Check Payment"
  wait_for 'Save and issue Receipt' && capture "$mode-payment-check" || fail "$mode: Check Payment opens"
  has "$mode-payment-check" 'Saving issues Receipt REC-0001' && pass "$mode: Check Payment says which Receipt it issues" ||
    fail "$mode: Check Payment says which Receipt it issues"
  tap 'Save and issue Receipt' || fail "$mode: tap Save and issue Receipt"
  wait_for 'Received · US\$20\.00' && pass "$mode: the Payment is saved and REC-0001 issued" || fail "$mode: the Payment is saved and REC-0001 issued"
  # A print that never finishes is given up after 30 s and tried again, so allow two waits.
  if wait_for 'text="Share PDF"' || wait_for 'text="Share PDF"'; then pass "$mode: the Receipt PDF is made"; else
    fail "$mode: the Receipt PDF is made"
    PID=$(adb shell pidof "$PKG" | tr -d '')
    [ -n "$PID" ] && adb logcat -d --pid="$PID" > "$OUT/$mode-receipt-logcat.txt" 2>/dev/null
    note "  $(grep -h 'MHIZHA_PDF_ERROR' "$OUT/$mode-receipt-logcat.txt" 2>/dev/null | head -3)"
  fi
  capture "$mode-receipt"
  adb shell input keyevent KEYCODE_BACK
  wait_for 'Part-paid · US\$40\.50' && pass "$mode: the Invoice is now Part-paid" || fail "$mode: the Invoice is now Part-paid"
  capture "$mode-invoice-part-paid"

  back_until 'Customers owe you' 3
  capture "$mode-home-owed"
  has "$mode-home-owed" 'Customers owe you US\$20\.50' && pass "$mode: Home shows what Customers owe" || fail "$mode: Home shows what Customers owe"
  has "$mode-home-owed" 'text="Needs you"' && pass "$mode: Home keeps the Needs you section" || fail "$mode: Home keeps the Needs you section"
  tap Documents && capture "$mode-documents-list" || fail "$mode: open Documents"
  has "$mode-documents-list" 'INV-0001' && pass "$mode: the Documents tab lists the Invoice" || fail "$mode: the Documents tab lists the Invoice"
  has "$mode-documents-list" 'REC-0001' && pass "$mode: the Documents tab lists the Receipt" || fail "$mode: the Documents tab lists the Receipt"

  # A Quotation from New, issued, marked Accepted and turned into an Invoice
  # with the same lines. The Quotation then shows what was invoiced.
  tap 'New Quotation, Invoice, Payment or Customer' && tap 'Quotation, Offer a price for a Job' || fail "$mode: New offers a Quotation"
  wait_for 'Who is it for?' || fail "$mode: New Quotation asks who it is for"
  tap 'Test Customer' || fail "$mode: pick the Quotation's Customer"
  wait_for 'What are you quoting for?' && pass "$mode: New Quotation asks what you are quoting for" || fail "$mode: New Quotation asks what you are quoting for"
  tap 'Type a line' || fail "$mode: open Type a line on the Quotation"
  type_into Description 'Wiring' || fail "$mode: type the Quotation line"
  hide_keyboard
  type_into 'Unit price \(US\$\)' '100' || fail "$mode: type the Quotation price"
  hide_keyboard
  tap 'Add line' || fail "$mode: add the Quotation line"
  tap Next || fail "$mode: tap Next to check the Quotation"
  wait_for 'Check and issue' && to_end || fail "$mode: the Quotation's check step opens"
  # Valid until, Deposit asked, Lead time and Discount are behind More details.
  open_more 'More details. Valid until[^"]*' 'text="Valid until"' && capture "$mode-quotation-check" ||
    fail "$mode: the Quotation's More details offer Valid until"
  has "$mode-quotation-check" '30 days after issue' && pass "$mode: a Quotation is valid for 30 days unless changed" || fail "$mode: a Quotation is valid for 30 days unless changed"
  tap Done || fail "$mode: back from the Quotation's More details"
  to_end
  capture "$mode-quotation-check-end"
  tap 'Issue QUO-0001' || fail "$mode: tap Issue QUO-0001"
  capture "$mode-quotation-confirm"
  tap 'Issue QUO-0001' || fail "$mode: confirm Issue QUO-0001"
  wait_for 'Issued · US\$100\.00' && pass "$mode: the Quotation is issued as QUO-0001" || fail "$mode: the Quotation is issued as QUO-0001"
  capture "$mode-quotation"
  tap 'Mark Accepted' && capture "$mode-quotation-accept" || fail "$mode: open Mark Accepted"
  tap 'Mark Accepted' || fail "$mode: confirm Mark Accepted"
  wait_for 'Accepted · US\$100\.00' && pass "$mode: the Quotation is marked Accepted" || fail "$mode: the Quotation is marked Accepted"
  capture "$mode-quotation-accepted"
  # A Deposit on the Accepted Quotation, then applied when its Invoice is issued.
  tap 'Record Deposit' || fail "$mode: tap Record Deposit"
  wait_for 'Amount received' && capture "$mode-deposit" || fail "$mode: Record Deposit opens the Payment"
  type_into 'Amount received \(US\$\)' '30' || fail "$mode: type the Deposit"
  hide_keyboard
  capture "$mode-deposit-filled"
  has "$mode-deposit-filled" 'Deposit on QUO-0001, [^"]*US\$30\.00 from this Payment' &&
    pass "$mode: the amount fills the Deposit" || fail "$mode: the amount fills the Deposit"
  tap 'Check Payment' && wait_for 'Save and issue Receipt' || fail "$mode: check the Deposit"
  tap 'Save and issue Receipt' || fail "$mode: save the Deposit"
  wait_for 'Received · US\$30\.00' && pass "$mode: the Deposit is saved with REC-0002" || fail "$mode: the Deposit is saved with REC-0002"
  capture "$mode-deposit-receipt"
  adb shell input keyevent KEYCODE_BACK
  wait_for 'Accepted · US\$100\.00' && capture "$mode-quotation-deposit" || fail "$mode: back to the Quotation after the Deposit"
  has "$mode-quotation-deposit" 'US\$30\.00, taken off its Invoice' &&
    pass "$mode: the Quotation shows the Deposit held" || fail "$mode: the Quotation shows the Deposit held"
  tap 'Make an Invoice' || fail "$mode: tap Make an Invoice"
  # It opens at the check step, its lines filled in; a small scroll brings them into view.
  wait_for 'Check and issue' && pass "$mode: Make an Invoice opens at the check step" || fail "$mode: Make an Invoice opens at the check step"
  adb shell input swipe 360 900 360 600 300
  capture "$mode-invoice-from-quotation"
  has "$mode-invoice-from-quotation" 'Wiring' && pass "$mode: the Invoice copies the Quotation's lines" || fail "$mode: the Invoice copies the Quotation's lines"
  to_end
  capture "$mode-invoice-2-check"
  has "$mode-invoice-2-check" 'Deposit to apply' && pass "$mode: issuing offers the Deposit to apply" || fail "$mode: issuing offers the Deposit to apply"
  # How this works opens its Help topic over the screen; Back returns to it as it was, typing kept.
  tap_field 'Deposit to apply \(US\$\)' && adb shell input keyevent KEYCODE_MOVE_END $(printf 'KEYCODE_DEL %.0s' 1 2 3 4 5 6) && adb shell input text '25' ||
    fail "$mode: type a smaller Deposit to apply"
  hide_keyboard
  to_end
  tap 'How this works: Deposit and Credit' || fail "$mode: tap How this works"
  wait_for 'A Deposit is money paid before the work' && capture "$mode-how-topic" && pass "$mode: How this works opens its topic" ||
    fail "$mode: How this works opens its topic"
  adb shell input keyevent KEYCODE_BACK
  wait_for 'Deposit to apply' && to_end && capture "$mode-how-back" || fail "$mode: Back returns to Check and issue"
  has "$mode-how-back" 'text="25"' && pass "$mode: Back returns to the screen with what was typed" ||
    fail "$mode: Back returns to the screen with what was typed"
  tap 'Apply US\$30\.00' || fail "$mode: apply all the Deposit again"
  to_end
  tap 'Issue INV-0002' && capture "$mode-invoice-2-confirm" && tap 'Issue INV-0002' || fail "$mode: issue INV-0002"
  wait_for 'Part-paid · US\$100\.00' && pass "$mode: the Invoice from the Quotation is issued with the Deposit applied" ||
    fail "$mode: the Invoice from the Quotation is issued with the Deposit applied"
  capture "$mode-invoice-2"
  has "$mode-invoice-2" 'Deposit applied \(REC-0003\)' && pass "$mode: the Invoice shows the Deposit applied" || fail "$mode: the Invoice shows the Deposit applied"
  has "$mode-invoice-2" 'From the Quotation' && pass "$mode: the Invoice names its Quotation" || fail "$mode: the Invoice names its Quotation"
  adb shell input keyevent KEYCODE_BACK
  wait_for 'remaining US\$0\.00' && pass "$mode: the Quotation shows what is invoiced and what remains" || fail "$mode: the Quotation shows what is invoiced and what remains"
  capture "$mode-quotation-invoiced"
  back_until 'Customers owe you' 3

  # Credit and a Refund: a Payment above what is owed keeps the rest as Credit
  # after Check Payment; the Customer shows it apart from what they owe, and
  # Refund pays it back as REF-0001 with its PDF.
  tap Customers && tap 'Test Customer, [^"]*' || fail "$mode: open the Customer for Credit"
  wait_for 'Record Payment' && tap 'Record Payment' || fail "$mode: Record Payment from the Customer"
  wait_for 'What it pays, oldest first' || fail "$mode: the Payment opens from the Customer"
  type_into 'Amount received \(US\$\)' '100' || fail "$mode: type an overpayment"
  hide_keyboard
  to_end
  capture "$mode-overpayment"
  has "$mode-overpayment" 'US\$9\.50 is more than the ticked items take' && has "$mode-overpayment" 'It becomes Test Customer(&apos;|.)s Credit' &&
    pass "$mode: money above what is owed is offered as Credit" || fail "$mode: money above what is owed is offered as Credit"
  tap 'Check Payment' && wait_for 'Save and issue Receipt' && capture "$mode-overpayment-check" || fail "$mode: check the overpayment"
  has "$mode-overpayment-check" 'Kept as Credit' && pass "$mode: Check Payment confirms the Credit kept" || fail "$mode: Check Payment confirms the Credit kept"
  tap 'Save and issue Receipt' || fail "$mode: save the overpayment"
  wait_for 'Received · US\$100\.00' && pass "$mode: the overpayment is saved with its Receipt" || fail "$mode: the overpayment is saved with its Receipt"
  capture "$mode-overpayment-receipt"
  adb shell input keyevent KEYCODE_BACK
  wait_for 'Money you hold for them' && capture "$mode-customer-credit" || fail "$mode: the Customer shows the money held"
  has "$mode-customer-credit" 'US\$9\.50' && pass "$mode: the Customer shows the Credit held apart" || fail "$mode: the Customer shows the Credit held apart"
  tap 'Refund money you hold' || fail "$mode: tap Refund money you hold"
  wait_for 'Pay back to' && capture "$mode-refund" || fail "$mode: the Refund opens"
  # Only Credit is held, so it is chosen, with all of it as the amount.
  has "$mode-refund" 'Credit, US\$9\.50 held, chosen' && has "$mode-refund" 'text="9\.50"' &&
    pass "$mode: the one Credit held is chosen, all of it filled in" || fail "$mode: the one Credit held is chosen, all of it filled in"
  to_end
  type_into Reason 'Not%sneeded' || fail "$mode: type the Refund reason"
  hide_keyboard
  capture "$mode-refund-filled"
  tap 'Issue Refund REF-0001' || fail "$mode: tap Issue Refund"
  wait_for 'Refunded · US\$9\.50' && pass "$mode: the Refund is issued as REF-0001" || fail "$mode: the Refund is issued as REF-0001"
  if wait_for 'text="Share PDF"' || wait_for 'text="Share PDF"'; then pass "$mode: the Refund PDF is made"; else fail "$mode: the Refund PDF is made"; fi
  capture "$mode-refund-issued"
  back_until 'Customers owe you' 3

  # An Opening balance from the Customer: it is listed, worded as the spec
  # says, and adds to what they owe.
  tap Customers && tap 'Test Customer, Main site[^"]*' || fail "$mode: open the Customer for an Opening balance"
  to_end
  tap 'Add opening balance' && capture "$mode-opening-add" || fail "$mode: open Add opening balance"
  has "$mode-opening-add" 'Money customers owed you' && pass "$mode: Add opening balance opens" || fail "$mode: Add opening balance opens"
  type_into 'Amount still owed \(US\$\)' '450' || { to_end; type_into 'Amount still owed \(US\$\)' '450'; } || fail "$mode: type the amount owed"
  hide_keyboard
  to_end
  # The invoice number is on the sheet's second page, behind More details.
  open_more 'More details[^"]*' 'content-desc="Invoice number"' || fail "$mode: open the Opening balance's More details"
  type_into 'Invoice number' '1234' || fail "$mode: type the invoice number"
  hide_keyboard
  tap Done || fail "$mode: back from the Opening balance's More details"
  to_end
  tap Save || fail "$mode: save the Opening balance"
  sleep 2
  to_end
  capture "$mode-customer-opening"
  has "$mode-customer-opening" 'Opening balance · invoice 1234 · US\$450\.00 owed' &&
    pass "$mode: the Customer lists the Opening balance" || fail "$mode: the Customer lists the Opening balance"
  back_until 'Customers owe you' 4
  capture "$mode-home-opening"
  has "$mode-home-opening" 'Customers owe you US\$450\.00' && pass "$mode: the Opening balance adds to what Customers owe" ||
    fail "$mode: the Opening balance adds to what Customers owe"

  # Cancel and replace: INV-0001 (paid in full) is Cancelled with a reason; its
  # money becomes Credit, offered on the replacement Draft, which is issued as
  # INV-0003 with that Credit applied. INV-0001 says when and why it was
  # Cancelled, names its replacement and shares its CANCELLED copy.
  tap Documents && tap 'INV-0001, [^"]*' || fail "$mode: open INV-0001 from Documents"
  wait_for 'Paid · US\$40\.50' || fail "$mode: INV-0001 is Paid"
  to_end
  capture "$mode-invoice-actions"
  has "$mode-invoice-actions" 'text="Cancel INV-0001"' && pass "$mode: the Invoice offers Cancel at its foot" || fail "$mode: the Invoice offers Cancel at its foot"
  tap 'Cancel and replace' || fail "$mode: tap Cancel and replace"
  wait_for 'Why is it cancelled?' && capture "$mode-cancel-replace" || fail "$mode: Cancel and replace asks why"
  has "$mode-cancel-replace" 'goes back to the Deposit it came from, or to the Customer' && pass "$mode: Cancel says where the money goes" || fail "$mode: Cancel says where the money goes"
  type_into 'Why is it cancelled\?' 'Wrong%sprice' || fail "$mode: type why it is cancelled"
  hide_keyboard
  tap 'Cancel and make a new Draft' || fail "$mode: tap Cancel and make a new Draft"
  wait_for 'What are you charging for?' && pass "$mode: the replacement Draft opens at its lines" || fail "$mode: the replacement Draft opens at its lines"
  tap Next && wait_for 'Check and issue' && capture "$mode-replacement-check" || fail "$mode: check the replacement"
  has "$mode-replacement-check" 'Replaces INV-0001, which is Cancelled' && pass "$mode: the replacement names the Invoice it replaces" ||
    fail "$mode: the replacement names the Invoice it replaces"
  to_end
  capture "$mode-replacement-check-end"
  has "$mode-replacement-check-end" 'Credit to apply' && pass "$mode: the replacement suggests the money released" || fail "$mode: the replacement suggests the money released"
  tap 'Issue INV-0003' && capture "$mode-replacement-confirm" && tap 'Issue INV-0003' || fail "$mode: issue INV-0003"
  wait_for 'Paid · US\$40\.50' && pass "$mode: the replacement is issued with the Credit applied" || fail "$mode: the replacement is issued with the Credit applied"
  capture "$mode-replacement"
  adb shell input keyevent KEYCODE_BACK
  wait_for 'Cancelled on' && capture "$mode-invoice-cancelled" || fail "$mode: back to the Cancelled Invoice"
  has "$mode-invoice-cancelled" 'Wrong price' && has "$mode-invoice-cancelled" 'Open INV-0003, its replacement' &&
    pass "$mode: the Cancelled Invoice says why and names its replacement" || fail "$mode: the Cancelled Invoice says why and names its replacement"
  if wait_for 'Share the CANCELLED PDF' || wait_for 'Share the CANCELLED PDF'; then pass "$mode: the CANCELLED copy of the PDF is made"; else
    fail "$mode: the CANCELLED copy of the PDF is made"
  fi
  capture "$mode-invoice-cancelled-pdf"
  back_until 'Customers owe you' 4

  # A Write-off: the Opening balance owed will never be paid. It shows Closed
  # and no longer adds to what Customers owe.
  tap Customers && tap 'Test Customer, Main site[^"]*' || fail "$mode: open the Customer for a Write-off"
  to_end
  tap 'Opening balance · invoice 1234[^"]*' && capture "$mode-opening-sheet" || fail "$mode: open the Opening balance"
  has "$mode-opening-sheet" 'Never going to be paid' && fail "$mode: the Write-off reason waits for Write off" ||
    pass "$mode: the Write-off reason waits for Write off"
  tap 'Write off' && capture "$mode-opening-write-off" || fail "$mode: tap Write off"
  type_into 'Never going to be paid\? Say why' 'Business%sclosed' || fail "$mode: type why it will never be paid"
  hide_keyboard
  tap 'Write off US\$450\.00' || fail "$mode: tap Write off"
  sleep 2
  to_end
  capture "$mode-customer-written-off"
  has "$mode-customer-written-off" 'Closed: written off' && pass "$mode: the Opening balance is written off and Closed" ||
    fail "$mode: the Opening balance is written off and Closed"
  back_until 'Customers owe you' 4
  capture "$mode-home-written-off"
  has "$mode-home-written-off" 'Customers owe you US\$450\.00' && fail "$mode: the Write-off leaves what Customers owe" ||
    pass "$mode: the Write-off leaves what Customers owe"

  # The Money tab: money received this month, invoiced sales, what is owed and
  # held on the last day, and the VAT limit. Last month and chosen dates too.
  tap Money && capture "$mode-money-figures" || fail "$mode: open Money with records"
  has "$mode-money-figures" 'Money received, [^"]*US\$' && pass "$mode: Money shows money received" || fail "$mode: Money shows money received"
  has "$mode-money-figures" 'Invoiced sales in these dates' && pass "$mode: Money shows invoiced sales" || fail "$mode: Money shows invoiced sales"
  has "$mode-money-figures" 'profit|[Cc]ash in hand' && fail "$mode: Money never shows profit or cash in hand" ||
    pass "$mode: Money never shows profit or cash in hand"
  to_end && capture "$mode-money-end"
  has "$mode-money-end" 'Deposits you hold' && has "$mode-money-end" 'Credit you hold' &&
    pass "$mode: Money shows Deposits and Credit held" || fail "$mode: Money shows Deposits and Credit held"
  has "$mode-money-end" 'Sales in the last 12 months' && pass "$mode: Money shows the VAT limit" || fail "$mode: Money shows the VAT limit"
  # The Review (spec section 9) opens from Money at any time: before the first
  # Accounting period ends it says when it will be ready; after, its items.
  tap '[^"]*review, [^"]*' && capture "$mode-review" || fail "$mode: open the Review from Money"
  has "$mode-review" 'No review yet|Answer what you can now' &&
    pass "$mode: the Review opens from Money" || fail "$mode: the Review opens from Money"
  back_until 'Choose dates' 2 || fail "$mode: back from the Review to Money"
  to_top; tap 'Choose dates' && capture "$mode-money-choose" || fail "$mode: tap Choose dates"
  has "$mode-money-choose" 'From, [0-9]' && pass "$mode: Choose dates shows From and To" || fail "$mode: Choose dates shows From and To"
  tap Home || fail "$mode: back to Home from Money"

  # Back up (spec section 11): the password typed twice, the file made and
  # the Share menu opened, then "Did you save the backup somewhere safe?".
  tap Settings || fail "$mode: open Settings for Back up"
  found=1
  for _ in 1 2 3 4; do tap_once 'Back up, [^"]*' && { found=0; break; }; adb shell input swipe 360 1000 360 500 300; sleep 1; done
  [ $found -eq 0 ] && capture "$mode-backup" || fail "$mode: open Back up from Settings"
  has "$mode-backup" 'Not backed up' && has "$mode-backup" 'text="Backup password"' &&
    pass "$mode: Back up asks for a backup password the first time" || fail "$mode: Back up asks for a backup password the first time"
  type_into 'Backup password' 'short' || fail "$mode: type a short backup password"
  hide_keyboard
  tap 'Make the backup' && capture "$mode-backup-short" || fail "$mode: tap Make the backup"
  has "$mode-backup-short" 'Use at least 8 characters' && pass "$mode: a short backup password is refused" || fail "$mode: a short backup password is refused"
  type_into 'Backup password' 'enough1' || fail "$mode: type the backup password"
  type_into 'Type it again' 'shortenough1' || fail "$mode: type the backup password again"
  hide_keyboard
  tap 'Make the backup' || fail "$mode: make the backup"
  # The Share menu opens over the app; close it without saving.
  if wait_for_share; then pass "$mode: the backup opens the Share menu"; else fail "$mode: the backup opens the Share menu"; fi
  capture "$mode-backup-share"
  adb shell input keyevent KEYCODE_BACK
  if wait_for 'Did you save the backup somewhere safe'; then pass "$mode: Back up asks if the file was saved"; else fail "$mode: Back up asks if the file was saved"; fi
  capture "$mode-backup-ask"
  tap 'No' && capture "$mode-backup-no" || fail "$mode: answer No"
  has "$mode-backup-no" 'Not backed up' && has "$mode-backup-no" 'text="Try again"' &&
    pass "$mode: No shows Not backed up" || fail "$mode: No shows Not backed up"
  tap 'Try again' || fail "$mode: back up again"
  wait_for_share || fail "$mode: the Share menu opens again"
  adb shell input keyevent KEYCODE_BACK
  wait_for 'Did you save the backup somewhere safe' && tap "Yes, it's saved" && capture "$mode-backup-yes" || fail "$mode: answer Yes"
  has "$mode-backup-yes" 'Backed up on' && pass "$mode: Yes says when it was backed up" || fail "$mode: Yes says when it was backed up"
  to_end && tap 'Show the backup password, [^"]*' && capture "$mode-backup-password" || fail "$mode: show the backup password"
  has "$mode-backup-password" 'shortenough1' && pass "$mode: Settings shows the backup password" || fail "$mode: Settings shows the backup password"
  # Settings keeps its place under Back up, so look for the Back up row, not the top.
  back_until 'content-desc="Back up, ' 2 || fail "$mode: back from Back up to Settings"
  # Back up sits in This phone, below the screen's end.
  for _ in 1 2 3 4; do capture "$mode-settings-backed-up"; has "$mode-settings-backed-up" 'Back up, ' && break; adb shell input swipe 360 1000 360 500 300; done
  has "$mode-settings-backed-up" 'Back up, Last backup' && pass "$mode: Yes records the backup date" || fail "$mode: Yes records the backup date"

  # Restore from Settings (spec section 11): replaces everything, so RESTORE is typed first.
  found=1
  for _ in 1 2 3 4; do tap_once 'Restore from a backup, [^"]*' && { found=0; break; }; adb shell input swipe 360 1000 360 500 300; sleep 1; done
  [ $found -eq 0 ] && capture "$mode-restore" || fail "$mode: open Restore from Settings"
  has "$mode-restore" 'Type RESTORE to go on' && has "$mode-restore" 'A copy of what[^"]*s here is kept first' &&
    pass "$mode: Restore from Settings asks for RESTORE and says a copy is kept" || fail "$mode: Restore from Settings asks for RESTORE and says a copy is kept"
  tap_field 'Type RESTORE to go on' && adb shell input text 'restor' || fail "$mode: type the wrong word"
  hide_keyboard
  tap 'Confirm RESTORE' && capture "$mode-restore-wrong" || fail "$mode: tap Confirm RESTORE"
  has "$mode-restore-wrong" 'Type RESTORE in capital letters' && pass "$mode: Restore refuses anything but RESTORE" || fail "$mode: Restore refuses anything but RESTORE"
  tap_field 'Type RESTORE to go on' && adb shell input keyevent KEYCODE_MOVE_END $(printf 'KEYCODE_DEL %.0s' 1 2 3 4 5 6) && adb shell input text 'RESTORE' || fail "$mode: type RESTORE"
  hide_keyboard
  # Android's file picker can take a while to come up; wait for it before the screenshot.
  tap 'Confirm RESTORE' && wait_for 'Pick the backup file' && capture "$mode-restore-pick" || fail "$mode: go on to pick the file"
  has "$mode-restore-pick" 'text="Pick the backup file"' && pass "$mode: after RESTORE, Restore asks for the backup file" || fail "$mode: after RESTORE, Restore asks for the backup file"
  back_until 'content-desc="Restore from a backup, ' 2 || fail "$mode: back from Restore to Settings"
  adb shell input keyevent KEYCODE_BACK

  # Archive Customer: the Customers tab then offers "Show archived".
  tap Customers && tap 'Test Customer, Main site[^"]*' || fail "$mode: open the Customer to archive"
  to_end
  tap 'Archive Customer' || fail "$mode: tap Archive Customer"
  sleep 1
  adb shell input keyevent KEYCODE_BACK
  wait_for 'Show archived' && capture "$mode-customers-archived" || fail "$mode: the Customers tab offers Show archived"
  has "$mode-customers-archived" 'Show archived' && pass "$mode: Archive Customer hides them behind Show archived" ||
    fail "$mode: Archive Customer hides them behind Show archived"
  tap 'Show archived' && capture "$mode-customers-show-archived" || fail "$mode: tap Show archived"
  has "$mode-customers-show-archived" 'Test Customer' && pass "$mode: Show archived lists the archived Customer" ||
    fail "$mode: Show archived lists the archived Customer"
  tap Home

  # The problem report from Settings.
  # Help sits below the setup pages and About, so scroll to it.
  tap Settings && to_end && tap 'Send a problem report' && capture "$mode-report" || fail "$mode: open the problem report from Settings"
  has "$mode-report" 'Mhizha problem report [0-9-]*\.txt' && has "$mode-report" 'text="Share the report"' &&
    pass "$mode: Settings opens the problem report" || fail "$mode: Settings opens the problem report"
  has "$mode-report" 'Record counts' && pass "$mode: the report shows record counts" || fail "$mode: the report shows record counts"
  has "$mode-report" 'Test Customer|0771234567' && fail "$mode: the report holds no Customer details" || pass "$mode: the report holds no Customer details"

  # Updates and Help, at the end of Settings. The site may not have a version
  # file yet, so any plain answer from Check for updates passes.
  adb shell input keyevent KEYCODE_BACK
  to_end && capture "$mode-settings-end"
  has "$mode-settings-end" 'Check once a day' && pass "$mode: Settings has the daily update check switch" || fail "$mode: Settings has the daily update check switch"
  tap 'Check for updates, [^"]*' || fail "$mode: tap Check for updates"
  sleep 15
  capture "$mode-update-check"
  has "$mode-update-check" 'is the latest version|Could not reach the site|is ready\. Make a Backup' &&
    pass "$mode: Check for updates answers" || fail "$mode: Check for updates answers"
  tap 'Help and guides, [^"]*' && capture "$mode-help" || fail "$mode: open Help"
  has "$mode-help" 'Make a Quotation' && pass "$mode: Help shows the tutorials" || fail "$mode: Help shows the tutorials"
  to_end && to_end && to_end && to_end && capture "$mode-help-end"
  has "$mode-help-end" 'issues are public' && pass "$mode: Help warns that GitHub issues are public" || fail "$mode: Help warns that GitHub issues are public"

  # The red banner when a check on open fails, through the test build's link.
  open_link 'mhizha-test://self-test/check-failed'
  if wait_for 'A check failed'; then pass "$mode: a failed check shows the banner"; else fail "$mode: a failed check shows the banner"; fi
  capture "$mode-check-failed"
  has "$mode-check-failed" 'content-desc="Customers"' && pass "$mode: the banner does not block work" || fail "$mode: the banner does not block work"
  tap '! A check failed. Please send a problem report.' && capture "$mode-check-report" || fail "$mode: tap the banner"
  has "$mode-check-report" 'text="Share the report"' && pass "$mode: the banner opens the problem report" || fail "$mode: the banner opens the problem report"

  # The problem screen, through the test build's link.
  open_link 'mhizha-test://self-test/error'
  if wait_for 'Your records are safe'; then pass "$mode: an unexpected error shows the problem screen"; else fail "$mode: an unexpected error shows the problem screen"; fi
  capture "$mode-problem"
  has "$mode-problem" 'text="Restart"' && pass "$mode: problem screen offers Restart" || fail "$mode: problem screen offers Restart"
  tap 'Send a problem report' && capture "$mode-problem-report" || fail "$mode: tap Send a problem report"
  has "$mode-problem-report" 'Mhizha problem report [0-9-]*\.txt' && has "$mode-problem-report" 'holds no Customer details' &&
    pass "$mode: the problem screen shows the report" || fail "$mode: the problem screen shows the report"
done
adb shell cmd uimode night no

# Local reminders still fire with Firebase push taken out (plugins/no-push.js):
# the test build sets one 20 s ahead, Mhizha goes to the background, and
# Android must show it.
note ""
note "## A local reminder fires"
API=$(adb shell getprop ro.build.version.sdk | tr -d '
')
[ "$API" -ge 33 ] && adb shell pm grant "$PKG" android.permission.POST_NOTIFICATIONS >/dev/null 2>&1
open_link 'mhizha-test://self-test/reminder'
if wait_for 'Test reminder set for'; then
  pass "a test reminder is set"
  adb shell input keyevent KEYCODE_HOME
  FIRED=no
  for _ in $(seq 1 24); do
    sleep 5
    # The title, or (where Android redacts it) a notification record of Mhizha's: the only one due now.
    if adb shell dumpsys notification --noredact 2>/dev/null | grep -qE "Mhizha test reminder|NotificationRecord\(.*pkg=$PKG "; then FIRED=yes; break; fi
  done
  [ "$FIRED" = yes ] && pass "the local reminder fires with Mhizha in the background" || fail "the local reminder fires with Mhizha in the background"
  adb shell dumpsys notification --noredact > "$OUT/notifications.txt" 2>/dev/null || true
else
  capture reminder-self-test
  fail "a test reminder is set"
fi

# The database checks, on the real expo-sqlite (spec section 14).
note ""
note "## Database checks on expo-sqlite"
open_link 'mhizha-test://self-test/db'
if wait_for 'Database checks:'; then
  capture db-checks
  RESULT=$(grep -o 'Database checks: [0-9]* passed, [0-9]* failed' "$OUT/db-checks.xml" | head -1)
  note "  ($RESULT)"
  echo "$RESULT" | grep -q ' 0 failed' && pass "database checks pass on expo-sqlite" || fail "database checks pass on expo-sqlite"
else
  fail "database checks ran (no result within 90 s)"
fi
PID=$(adb shell pidof "$PKG" | tr -d "\r")
[ -n "$PID" ] && adb logcat -d --pid="$PID" -s ReactNativeJS:V | grep 'MHIZHA_DB_CHECKS' > "$OUT/db-checks.txt" 2>/dev/null
[ -s "$OUT/db-checks.txt" ] && note "  $(sed 's/.*MHIZHA_DB_CHECKS //' "$OUT/db-checks.txt" | head -c 2000)"

# The PDF checks, on the real expo-print and the phone's WebView (spec section 10).
note ""
note "## PDF checks on expo-print"
open_link 'mhizha-test://self-test/pdf'
if wait_for 'PDF checks:' || wait_for 'PDF checks:'; then
  capture pdf-checks
  RESULT=$(grep -o 'PDF checks: [0-9]* passed, [0-9]* failed' "$OUT/pdf-checks.xml" | head -1)
  note "  ($RESULT)"
  echo "$RESULT" | grep -q ' 0 failed' && pass "PDF checks pass on expo-print" || fail "PDF checks pass on expo-print"
else
  capture pdf-checks
  fail "PDF checks ran (no result in time)"
fi
PID=$(adb shell pidof "$PKG" | tr -d "\r")
[ -n "$PID" ] && adb logcat -d --pid="$PID" -s ReactNativeJS:V | grep 'MHIZHA_PDF_CHECKS' > "$OUT/pdf-checks.txt" 2>/dev/null
[ -s "$OUT/pdf-checks.txt" ] && note "  $(sed 's/.*MHIZHA_PDF_CHECKS //' "$OUT/pdf-checks.txt" | head -c 2000)"

# Speed (ticket 08): the app makes the large sample in its own file and times
# opening Home, opening Documents and recording a Payment over it. Each time
# is printed; one over its limit (src/speed/timings.ts) fails the job.
note ""
note "## Speed on the large sample"
open_link 'mhizha-test://self-test/speed'
SPEED=no
# Making the sample can take minutes on the emulator: wait up to 15 minutes.
for _ in $(seq 1 10); do wait_for 'Speed checks:' && { SPEED=yes; break; }; done
capture speed
if [ "$SPEED" = yes ]; then
  PID=$(adb shell pidof "$PKG" | tr -d '\r')
  [ -n "$PID" ] && adb logcat -d --pid="$PID" -s ReactNativeJS:V | grep 'MHIZHA_SPEED' > "$OUT/speed.txt" 2>/dev/null
  TIMES=$(grep -oE '(Opening Home|Opening Documents|Recording a Payment): [0-9]+ ms \(limit [0-9]+ ms\)' "$OUT/speed.xml")
  [ "$(printf '%s\n' "$TIMES" | grep -c 'ms (limit')" -eq 3 ] && pass "the three times are measured" || fail "the three times are measured"
  while IFS= read -r line; do
    [ -z "$line" ] && continue
    MS=$(echo "$line" | sed -E 's/.*: ([0-9]+) ms .*/\1/')
    LIMIT=$(echo "$line" | sed -E 's/.*limit ([0-9]+) ms.*/\1/')
    if [ "$MS" -le "$LIMIT" ]; then pass "$line"; else fail "$line"; fi
  done <<< "$TIMES"
  grep -q 'Speed checks: [0-9]* passed, 0 failed' "$OUT/speed.xml" && pass "speed checks report no failure" || fail "speed checks report no failure"
else
  fail "speed checks ran (no result within 15 minutes)"
fi

PID=$(adb shell pidof "$PKG" | tr -d '\r')
[ -n "$PID" ] && adb logcat -d --pid="$PID" > "$OUT/app-logcat.txt" 2>/dev/null
adb logcat -d -b crash > "$OUT/crash-logcat.txt" 2>/dev/null
# Android 10's WebView reports file-descriptor warnings as tombstones with
# signal 35 and carries on; only a Java crash or another signal is a crash.
if grep -B1 -A8 -E "Process: $PKG|>>> $PKG <<<" "$OUT/crash-logcat.txt" | grep -E 'FATAL EXCEPTION|signal [0-9]+' | grep -qv 'signal 35 '; then
  fail "no crash"; else pass "no crash"; fi

[ -n "${GITHUB_STEP_SUMMARY:-}" ] && cat "$SUMMARY" >> "$GITHUB_STEP_SUMMARY"
exit $FAILED
