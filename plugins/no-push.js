// Takes Firebase Cloud Messaging back out of the Android build (spec section
// 2: no tracking, no services Mhizha does not use). expo-notifications pulls
// in firebase-messaging for push, but Mhizha only sets local reminders, which
// Android's AlarmManager and expo-notifications' own boot receiver deliver.
// Each entry below is removed from the merged manifest with
// tools:node="remove"; scripts/ci/check-manifest.sh proves they are gone.
const { AndroidConfig, withAndroidManifest } = require("expo/config-plugins");

const PERMISSIONS = [
  "com.google.android.c2dm.permission.RECEIVE",
  "android.permission.WAKE_LOCK",
  "android.permission.ACCESS_NETWORK_STATE",
];

const COMPONENTS = {
  receiver: [
    "com.google.firebase.iid.FirebaseInstanceIdReceiver",
    "com.google.android.datatransport.runtime.scheduling.jobscheduling.AlarmManagerSchedulerBroadcastReceiver",
  ],
  service: [
    "com.google.firebase.messaging.FirebaseMessagingService",
    "expo.modules.notifications.service.ExpoFirebaseMessagingService",
    "com.google.firebase.components.ComponentDiscoveryService",
    "com.google.android.datatransport.runtime.backends.TransportBackendDiscovery",
    "com.google.android.datatransport.runtime.scheduling.jobscheduling.JobInfoSchedulerService",
  ],
  provider: ["com.google.firebase.provider.FirebaseInitProvider"],
};

const removed = (name) => ({
  $: { "android:name": name, "tools:node": "remove" },
});

function withNoPush(config) {
  return withAndroidManifest(config, (c) => {
    const manifest = AndroidConfig.Manifest.ensureToolsAvailable(c.modResults);
    const perms = (manifest.manifest["uses-permission"] ??= []).filter(
      (p) => !PERMISSIONS.includes(p.$["android:name"]),
    );
    manifest.manifest["uses-permission"] = [
      ...perms,
      ...PERMISSIONS.map(removed),
    ];
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(manifest);
    for (const [tag, names] of Object.entries(COMPONENTS)) {
      const kept = (app[tag] ?? []).filter(
        (x) => !names.includes(x.$["android:name"]),
      );
      app[tag] = [...kept, ...names.map(removed)];
    }
    c.modResults = manifest;
    return c;
  });
}

module.exports = withNoPush;
module.exports.PERMISSIONS = PERMISSIONS;
module.exports.COMPONENTS = COMPONENTS;
