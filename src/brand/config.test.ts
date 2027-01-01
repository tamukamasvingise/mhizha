import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { themes } from "../ui/tokens";

// Spec, The mark: the app config and the splash plugin put the chevron images
// in the Android build, and the template's splash logo is overwritten.

const require = createRequire(import.meta.url);
const ROOT = resolve(__dirname, "../..");
type Plugin = string | [string, Record<string, string>];
const { expo } = require("../../app.config.js") as {
  expo: {
    icon: string;
    android: { adaptiveIcon: Record<string, string> };
    plugins: Plugin[];
  };
};
const options = (name: string) =>
  (
    expo.plugins.find((p) => Array.isArray(p) && p[0] === name) as
      [string, Record<string, string>] | undefined
  )?.[1];
const splash = require("../../plugins/splash.js") as {
  writeSplash: (
    projectRoot: string,
    res: string,
    o: Record<string, string>,
  ) => void;
};
const sha = (f: string) =>
  createHash("sha256").update(readFileSync(f)).digest("hex");

describe("the app config", () => {
  it("uses the chevron images for the launcher, adaptive and themed icon", () => {
    expect(expo.icon).toBe("./assets/icon.png");
    expect(expo.android.adaptiveIcon).toEqual({
      backgroundColor: themes.light.brand,
      foregroundImage: "./assets/android-icon-foreground.png",
      monochromeImage: "./assets/android-icon-monochrome.png",
    });
  });

  it("gives the reminder the same one-colour chevron, in the light brand colour", () => {
    expect(options("expo-notifications")).toEqual({
      icon: "./assets/android-icon-monochrome.png",
      color: themes.light.brand,
    });
  });

  it("shows the splash chevron in brand on page, light and dark", () => {
    expect(options("./plugins/splash.js")).toEqual({
      image: "./assets/splash-icon.png",
      backgroundColor: themes.light.page,
      darkImage: "./assets/splash-icon-dark.png",
      darkBackgroundColor: themes.dark.page,
    });
  });

  it("names only images that exist", () => {
    const named = JSON.stringify(expo).match(/\.\/assets\/[^"]+/g) ?? [];
    expect(named.length).toBeGreaterThan(0);
    for (const f of named) expect(existsSync(join(ROOT, f)), f).toBe(true);
  });
});

describe("the splash plugin", () => {
  // The Android template's own splash logo, at every density.
  const DENSITIES = ["mdpi", "hdpi", "xhdpi", "xxhdpi", "xxxhdpi"];
  const res = mkdtempSync(join(tmpdir(), "mhizha-res-"));
  for (const d of DENSITIES) {
    mkdirSync(join(res, `drawable-${d}`), { recursive: true });
    writeFileSync(
      join(res, `drawable-${d}`, "splashscreen_logo.png"),
      "template",
    );
  }
  splash.writeSplash(ROOT, res, options("./plugins/splash.js")!);
  const read = (f: string) => readFileSync(join(res, f), "utf8");

  it("leaves only the chevron as the splash logo, light and dark", () => {
    const logos = DENSITIES.flatMap((d) => [
      `drawable-${d}`,
      `drawable-night-${d}`,
    ]).filter((d) => existsSync(join(res, d, "splashscreen_logo.png")));
    expect(logos).toEqual(["drawable-xxxhdpi", "drawable-night-xxxhdpi"]);
    expect(sha(join(res, "drawable-xxxhdpi", "splashscreen_logo.png"))).toBe(
      sha(join(ROOT, "assets", "splash-icon.png")),
    );
    expect(
      sha(join(res, "drawable-night-xxxhdpi", "splashscreen_logo.png")),
    ).toBe(sha(join(ROOT, "assets", "splash-icon-dark.png")));
  });

  it("puts it on the page colour, light and dark", () => {
    expect(read("values/mhizha_splash.xml")).toContain(
      `<color name="mhizha_splash_page">${themes.light.page}</color>`,
    );
    expect(read("values-night/mhizha_splash.xml")).toContain(
      `<color name="mhizha_splash_page">${themes.dark.page}</color>`,
    );
    expect(read("drawable/mhizha_splash.xml")).toMatch(
      /@color\/mhizha_splash_page[\s\S]*@drawable\/splashscreen_logo/,
    );
  });

  it("uses the same chevron for the Android 12 and later splash", () => {
    const v31 = read("values-v31/mhizha_splash.xml");
    expect(v31).toContain(
      '<item name="android:windowSplashScreenBackground">@color/mhizha_splash_page</item>',
    );
    expect(v31).toContain(
      '<item name="android:windowSplashScreenAnimatedIcon">@drawable/splashscreen_logo</item>',
    );
  });
});

describe("the APK build", () => {
  it("fails if any Expo template image is left after prebuild", () => {
    expect(readFileSync(join(ROOT, "scripts/ci/build-apk.sh"), "utf8")).toMatch(
      /prebuild[^\n]*\n(#[^\n]*\n)?bash "\$\(dirname "\$0"\)\/check-no-template-images\.sh" android\/app\/src\/main\/res\n\(cd android/,
    );
  });
});
