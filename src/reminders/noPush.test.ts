import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Spec section 2: no SMS, notification-listener or accessibility permissions,
// and no Firebase push: reminders are local. The plugin removes what
// expo-notifications' firebase-messaging brings; check-manifest.sh proves the
// built manifest (CI) and the release APK leave all of it out.

const require = createRequire(import.meta.url);
const config = require("../../app.config.js") as {
  expo: { plugins: unknown[] };
};
const plugin = require("../../plugins/no-push.js") as {
  PERMISSIONS: string[];
  COMPONENTS: Record<string, string[]>;
};
const read = (f: string) =>
  readFileSync(new URL(`../../${f}`, import.meta.url), "utf8");

describe("Firebase push", () => {
  it("is taken out after expo-notifications brings it", () => {
    const names = config.expo.plugins.map((p) => (Array.isArray(p) ? p[0] : p));
    expect(names.indexOf("./plugins/no-push.js")).toBeGreaterThan(
      names.indexOf("expo-notifications"),
    );
  });

  it("removes the push permissions, receivers, services and provider", () => {
    expect(plugin.PERMISSIONS).toEqual([
      "com.google.android.c2dm.permission.RECEIVE",
      "android.permission.WAKE_LOCK",
      "android.permission.ACCESS_NETWORK_STATE",
    ]);
    expect(Object.values(plugin.COMPONENTS).flat()).toEqual(
      expect.arrayContaining([
        "com.google.firebase.iid.FirebaseInstanceIdReceiver",
        "com.google.firebase.messaging.FirebaseMessagingService",
        "com.google.firebase.provider.FirebaseInitProvider",
        "com.google.android.datatransport.runtime.scheduling.jobscheduling.JobInfoSchedulerService",
        "com.google.android.datatransport.runtime.scheduling.jobscheduling.AlarmManagerSchedulerBroadcastReceiver",
      ]),
    );
  });
});

describe("the manifest check", () => {
  const check = read("scripts/ci/check-manifest.sh");

  it("looks for every forbidden permission and service, and everything the plugin removes", () => {
    for (const name of [
      "android.permission.READ_SMS",
      "android.permission.RECEIVE_SMS",
      "android.permission.SEND_SMS",
      "android.permission.BIND_NOTIFICATION_LISTENER_SERVICE",
      "android.permission.BIND_ACCESSIBILITY_SERVICE",
      "android.service.notification.NotificationListenerService",
      "android.accessibilityservice.AccessibilityService",
      ...plugin.PERMISSIONS,
      ...Object.values(plugin.COMPONENTS).flat(),
    ])
      expect(check).toContain(`  ${name}\n`);
  });

  it("runs on the merged manifest in CI and on the release APK", () => {
    expect(read("scripts/ci/build-apk.sh")).toMatch(
      /check-manifest\.sh" "\$MERGED"/,
    );
    expect(read("scripts/ci/check-release-apk.sh")).toMatch(
      /check-manifest\.sh" "\$APK"/,
    );
  });

  it("is followed by a launch check that a local reminder still fires", () => {
    expect(read("scripts/ci/launch-check.sh")).toContain(
      "mhizha-test://self-test/reminder",
    );
  });
});
