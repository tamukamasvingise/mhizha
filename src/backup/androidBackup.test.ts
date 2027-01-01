import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const config = require("../../app.config.js") as {
  expo: { android: Record<string, unknown>; plugins: unknown[] };
};
const plugin = require("../../plugins/no-android-backup.js") as {
  rulesXml: string;
};

describe("Android's own app backup", () => {
  it("is turned off, so records never leave the phone without the backup password", () => {
    expect(config.expo.android.allowBackup).toBe(false);
    expect(config.expo.plugins).toContain("./plugins/no-android-backup.js");
  });

  it("also leaves everything out of cloud backup and phone-to-phone transfer on Android 12 and later", () => {
    for (const part of ["cloud-backup", "device-transfer"]) {
      const section = plugin.rulesXml
        .split(`<${part}>`)[1]!
        .split(`</${part}>`)[0]!;
      for (const domain of [
        "root",
        "file",
        "database",
        "sharedpref",
        "external",
        "device_root",
        "device_file",
        "device_database",
        "device_sharedpref",
      ])
        expect(section).toContain(`<exclude domain="${domain}" path="." />`);
    }
  });
});
