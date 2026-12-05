#!/usr/bin/env bash
# Proves what the Android manifest leaves out (spec section 2). Usage:
#   check-manifest.sh <AndroidManifest.xml | app.apk>
# An APK's manifest is read with aapt2 from the newest build-tools.
# - no SMS, notification-listener or accessibility permissions, and no
#   service guarded by BIND_NOTIFICATION_LISTENER_SERVICE or
#   BIND_ACCESSIBILITY_SERVICE;
# - none of Firebase Cloud Messaging's entries (plugins/no-push.js): Mhizha's
#   reminders are local.
set -euo pipefail

SRC="$1"
if [[ "$SRC" == *.apk ]]; then
  BT="$ANDROID_HOME/build-tools/$(ls "$ANDROID_HOME/build-tools" | sort -V | tail -1)"
  TEXT=$("$BT/aapt2" dump xmltree --file AndroidManifest.xml "$SRC")
else
  TEXT=$(cat "$SRC")
fi

FORBIDDEN=(
  android.permission.READ_SMS
  android.permission.RECEIVE_SMS
  android.permission.SEND_SMS
  android.permission.RECEIVE_MMS
  android.permission.RECEIVE_WAP_PUSH
  android.permission.BIND_NOTIFICATION_LISTENER_SERVICE
  android.permission.BIND_ACCESSIBILITY_SERVICE
  android.service.notification.NotificationListenerService
  android.accessibilityservice.AccessibilityService
  com.google.android.c2dm.permission.RECEIVE
  android.permission.WAKE_LOCK
  android.permission.ACCESS_NETWORK_STATE
  com.google.firebase.iid.FirebaseInstanceIdReceiver
  com.google.firebase.messaging.FirebaseMessagingService
  expo.modules.notifications.service.ExpoFirebaseMessagingService
  com.google.firebase.provider.FirebaseInitProvider
  com.google.firebase.components.ComponentDiscoveryService
  com.google.android.datatransport.runtime.backends.TransportBackendDiscovery
  com.google.android.datatransport.runtime.scheduling.jobscheduling.JobInfoSchedulerService
  com.google.android.datatransport.runtime.scheduling.jobscheduling.AlarmManagerSchedulerBroadcastReceiver
)

FAILED=0
for name in "${FORBIDDEN[@]}"; do
  if grep -qF "\"$name\"" <<<"$TEXT"; then echo "::error::The manifest declares $name."; FAILED=1
  else echo "Absent: $name"; fi
done
echo "Permissions declared:"
grep -oE '"android\.permission\.[A-Z_]+"|"[a-z.]+\.permission\.[A-Za-z_.]+"' <<<"$TEXT" | sort -u || true
exit "$FAILED"
