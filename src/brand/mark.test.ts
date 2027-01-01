import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { themes } from "../ui/tokens";
import { CHEVRON, chevronSvg } from "./mark";

// Spec, The mark: the chevron is Mhizha's one mark. Android crops an adaptive
// icon to any shape inside its 108dp square; only the centre circle 66dp
// across always shows (the safe zone).

const ROOT = resolve(__dirname, "../..");

describe("the chevron", () => {
  it("sits inside the adaptive icon safe zone, line ends included", () => {
    for (const [x, y] of CHEVRON.points)
      expect(
        Math.hypot(x - 54, y - 54) + CHEVRON.width / 2,
      ).toBeLessThanOrEqual(33);
  });

  it("as the mark, is the launcher chevron on the 24 icon grid, stroke 2 like the other icons", () => {
    const svg = chevronSvg("#C2410C");
    expect(svg).toContain('viewBox="0 0 24 24"');
    expect(svg).toContain(
      '<polyline points="4.36,17.82 12,4.73 19.64,17.82" stroke-width="2"',
    );
    expect(svg).toContain('stroke="#C2410C"');
    expect(svg).toContain('stroke-linecap="round"');
    expect(svg).not.toMatch(/gradient|filter|shadow/i);
  });

  it("is the mark and the favicon on the site, in brand, and the house is gone", () => {
    const out = mkdtempSync(join(tmpdir(), "mhizha-mark-"));
    const r = spawnSync(
      process.execPath,
      [
        "--disable-warning=MODULE_TYPELESS_PACKAGE_JSON",
        join(ROOT, "scripts", "site.mjs"),
        out,
      ],
      { cwd: ROOT, encoding: "utf8" },
    );
    expect(r.status, r.stderr).toBe(0);
    const page = readFileSync(join(out, "index.html"), "utf8");
    expect(page).toMatch(
      /class="name" href="\.\/"><svg[^>]*><polyline points="4.36,17.82 12,4.73 19.64,17.82"/,
    );
    const favicon = decodeURIComponent(
      /rel="icon" href="data:image\/svg\+xml,([^"]+)"/.exec(page)?.[1] ?? "",
    );
    expect(favicon).toContain('points="4.36,17.82 12,4.73 19.64,17.82"');
    expect(favicon).toContain(`stroke="${themes.light.brand}"`);
    expect(page).not.toContain("M5 20V10l7-6 7 6v10");
  });
});
