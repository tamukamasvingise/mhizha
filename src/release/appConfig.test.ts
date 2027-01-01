import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { afterEach, describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const CONFIG = require.resolve("../../app.config.js");
const pkg = require("../../package.json") as { version: string };

type Config = {
  expo: {
    name: string;
    version: string;
    scheme: string;
    android: {
      package: string;
      versionCode: number;
      blockedPermissions: string[];
    };
    extra: { build: number; selfTest: boolean; release: boolean };
  };
};

/** app.config.js as Expo reads it with these build settings. */
function configWith(env: Record<string, string | undefined>): Config["expo"] {
  const saved = { ...process.env };
  Object.assign(process.env, env);
  for (const [k, v] of Object.entries(env))
    if (v === undefined) delete process.env[k];
  delete require.cache[CONFIG];
  try {
    return (require(CONFIG) as Config).expo;
  } finally {
    process.env = saved;
  }
}

afterEach(() => {
  delete require.cache[CONFIG];
});

describe("the app config", () => {
  it("makes a .test build unless told it is the release", () => {
    const c = configWith({ MHIZHA_RELEASE: undefined, MHIZHA_BUILD: "41" });
    expect(c.android.package).toBe("io.github.tamukamasvingise.mhizha.test");
    expect(c.name).toBe("Mhizha test");
    expect(c.extra).toEqual({ build: 41, selfTest: true, release: false });
    expect(c.android.versionCode).toBe(41);
  });

  it("makes the release under the permanent package, with no self-test links", () => {
    const c = configWith({ MHIZHA_RELEASE: "1", MHIZHA_BUILD: "7" });
    expect(c.android.package).toBe("io.github.tamukamasvingise.mhizha");
    expect(c.name).toBe("Mhizha");
    expect(c.scheme).toBe("mhizha");
    expect(c.extra).toEqual({ build: 7, selfTest: false, release: true });
    expect(c.android.versionCode).toBe(7);
  });

  it("takes the version from package.json, so a tag can be checked against it", () => {
    expect(configWith({}).version).toBe(pkg.version);
  });

  it("declares no SMS, notification-listener or accessibility permissions in either build", () => {
    for (const release of ["1", undefined]) {
      const blocked = configWith({ MHIZHA_RELEASE: release }).android
        .blockedPermissions;
      expect(blocked).toEqual(
        expect.arrayContaining([
          "android.permission.READ_SMS",
          "android.permission.BIND_NOTIFICATION_LISTENER_SERVICE",
          "android.permission.BIND_ACCESSIBILITY_SERVICE",
        ]),
      );
    }
  });

  it("lets the app ask to read contacts, after a pick, but never to change them", () => {
    for (const release of ["1", undefined]) {
      const blocked = configWith({ MHIZHA_RELEASE: release }).android
        .blockedPermissions;
      expect(blocked).toContain("android.permission.WRITE_CONTACTS");
      expect(blocked).not.toContain("android.permission.READ_CONTACTS");
    }
    const manifest = readFileSync(
      "modules/phone-contact/android/src/main/AndroidManifest.xml",
      "utf8",
    );
    expect(manifest).toContain("android.permission.READ_CONTACTS");
  });
});
