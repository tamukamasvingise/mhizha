import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { themes } from "../ui/tokens";
import { readPng } from "./png";

// Spec, The mark: the launcher, adaptive, themed, notification and splash
// images are the chevron in Mhizha's flat colours, and every Expo template
// image is gone. scripts/icons.mjs draws them from src/brand/mark.ts.

const ROOT = resolve(__dirname, "../..");
const ASSETS = join(ROOT, "assets");
const sha = (b: Buffer) => createHash("sha256").update(b).digest("hex");

// SHA-256 of the images Expo's starter template put in assets/ (SDK 58) and
// of those its Android project template carries.
const TEMPLATE = [
  "fb139c2dee362ebf2070e23b96da6fc0d43f8492de38b8af1fd7223e19b5861d", // android-icon-background.png
  "9e3d0315a33c6799de601dd34cd8bf8cc3a8d16f3bf75592baec2ceb7240b391", // android-icon-foreground.png
  "6371fc2c12e33ad2215a86c281db3d682a81bebe7c957a842c13b8bf00cceb83", // android-icon-monochrome.png
  "a4e030697a7571b3e95d31860e4da55d2f98e5e861e2b55e414f45a8556828ba", // favicon.png
  "119462bb78eb240a65c869fc067ee599639b3cb5a41953f25c07b17d2a8c7e0f", // icon.png
  "5f4c0a732b6325bf4071d9124d2ae67e037cb24fcc9c482ef82bea742109a3b8", // splash-icon.png
  "be9fac5c4cda48c41dce592288c486524bba3e4ca7fa00c0a04a46928154b5bf", // res/drawable-xxxhdpi/splashscreen_logo.png
];

const WHITE = "#FFFFFF";
const hex = ([r, g, b]: number[]) =>
  `#${[r, g, b].map((n) => n!.toString(16).padStart(2, "0").toUpperCase()).join("")}`;

/** The pixel at a point of the 108-unit icon grid: colour and alpha. */
function at(file: string, gx: number, gy: number) {
  const img = readPng(readFileSync(join(ASSETS, file)));
  const x = Math.floor((gx / 108) * img.width);
  const y = Math.floor((gy / 108) * img.height);
  const i = (y * img.width + x) * 4;
  const p = [...img.rgba.subarray(i, i + 4)];
  return { colour: hex(p), alpha: p[3] };
}
// On the line just under the tip, in the open V, and in a corner.
const LINE: [number, number] = [54, 40];
const INSIDE: [number, number] = [54, 62];
const CORNER: [number, number] = [3, 3];

describe("the app images", () => {
  it("are only the chevron images, with no Expo template image left", () => {
    const files = readdirSync(ASSETS).sort();
    expect(files).toEqual([
      "android-icon-foreground.png",
      "android-icon-monochrome.png",
      "icon.png",
      "splash-icon-dark.png",
      "splash-icon.png",
    ]);
    for (const f of files)
      expect(TEMPLATE, f).not.toContain(sha(readFileSync(join(ASSETS, f))));
  });

  it("launcher: a white chevron on a flat #C2410C plate", () => {
    expect(at("icon.png", ...CORNER)).toEqual({
      colour: "#C2410C",
      alpha: 255,
    });
    expect(at("icon.png", ...INSIDE)).toEqual({
      colour: "#C2410C",
      alpha: 255,
    });
    expect(at("icon.png", ...LINE)).toEqual({ colour: WHITE, alpha: 255 });
  });

  it("adaptive foreground: the white chevron alone, the plate behind it is the background colour", () => {
    expect(at("android-icon-foreground.png", ...LINE)).toEqual({
      colour: WHITE,
      alpha: 255,
    });
    expect(at("android-icon-foreground.png", ...INSIDE).alpha).toBe(0);
    expect(at("android-icon-foreground.png", ...CORNER).alpha).toBe(0);
  });

  it("themed and notification: one colour, the chevron in its alpha", () => {
    const img = readPng(
      readFileSync(join(ASSETS, "android-icon-monochrome.png")),
    );
    const colours = new Set<string>();
    for (let i = 0; i < img.rgba.length; i += 4)
      if (img.rgba[i + 3]! > 0)
        colours.add(hex([...img.rgba.subarray(i, i + 3)]));
    expect([...colours]).toEqual([WHITE]);
    expect(at("android-icon-monochrome.png", ...LINE).alpha).toBe(255);
    expect(at("android-icon-monochrome.png", ...INSIDE).alpha).toBe(0);
  });

  it("splash: the chevron alone in brand, light and dark, on the page colour behind it", () => {
    expect(at("splash-icon.png", ...LINE)).toEqual({
      colour: themes.light.brand,
      alpha: 255,
    });
    expect(at("splash-icon-dark.png", ...LINE)).toEqual({
      colour: themes.dark.brand,
      alpha: 255,
    });
    for (const f of ["splash-icon.png", "splash-icon-dark.png"]) {
      expect(at(f, ...INSIDE).alpha).toBe(0);
      expect(at(f, ...CORNER).alpha).toBe(0);
    }
  });

  it("are what scripts/icons.mjs draws today", () => {
    const out = mkdtempSync(join(tmpdir(), "mhizha-icons-"));
    const r = spawnSync(
      process.execPath,
      [
        "--disable-warning=MODULE_TYPELESS_PACKAGE_JSON",
        join(ROOT, "scripts", "icons.mjs"),
        out,
      ],
      { cwd: ROOT, encoding: "utf8" },
    );
    expect(r.status, r.stderr).toBe(0);
    for (const f of readdirSync(ASSETS))
      expect(sha(readFileSync(join(out, f))), `${f}: run pnpm icons`).toBe(
        sha(readFileSync(join(ASSETS, f))),
      );
  });
});
