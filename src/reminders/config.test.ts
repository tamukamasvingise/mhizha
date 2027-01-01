import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const config = require("../../app.config.js") as {
  expo: { android: { blockedPermissions: string[] }; plugins: unknown[] };
};

// The build side of reminders. expo-notifications brings POST_NOTIFICATIONS
// (to ask to notify) and RECEIVE_BOOT_COMPLETED with a boot receiver that sets
// scheduled reminders again after a restart or an update. The APK build in CI
// checks the merged manifest holds both.
describe("Reminders in the app config", () => {
  it("lists the expo-notifications plugin by hand, with a notification icon", () => {
    const plugin = config.expo.plugins.find(
      (p) => Array.isArray(p) && p[0] === "expo-notifications",
    ) as [string, { icon: string }] | undefined;
    expect(plugin?.[1].icon).toBe("./assets/android-icon-monochrome.png");
  });

  it("blocks neither permission reminders need", () => {
    for (const p of [
      "android.permission.POST_NOTIFICATIONS",
      "android.permission.RECEIVE_BOOT_COMPLETED",
    ])
      expect(config.expo.android.blockedPermissions).not.toContain(p);
  });
});
