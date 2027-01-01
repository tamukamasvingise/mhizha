import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FONTS } from "../setup/store";
import { loadFontFiles } from "./fonts";
import { lineCount, textWidth } from "./measure";

/** Every app source file under src, tests left out. */
function sources(dir = "src"): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name);
    if (e.isDirectory()) return sources(path);
    return /\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name)
      ? [path]
      : [];
  });
}

describe("the Document fonts", () => {
  it("are built in for every font the Business can choose, in three weights", async () => {
    for (const font of FONTS) {
      const files = await loadFontFiles(font);
      for (const w of [400, 600, 700] as const)
        expect(
          Buffer.from(files[w], "base64").subarray(0, 4).toString("latin1"),
        ).toBe("wOF2");
    }
  });

  it("are not loaded at app start: only a page being made loads them", () => {
    const importers = sources().filter((f) =>
      /(?:from|require\()\s*['"][./]*(?:pdf\/)?fontFiles['"]/.test(
        readFileSync(f, "utf8"),
      ),
    );
    expect(importers).toEqual([]);
    const loaders = sources().filter((f) =>
      /import\(\s*['"][./]*(?:pdf\/)?fontFiles['"]\s*\)/.test(
        readFileSync(f, "utf8"),
      ),
    );
    expect(loaders).toEqual([join("src", "pdf", "fonts.ts")]);
  });

  it("match the font packages they were made from", () => {
    expect(() =>
      execFileSync(process.execPath, ["scripts/pdf-fonts.mjs", "--check"], {
        stdio: "pipe",
      }),
    ).not.toThrow();
  });
});

describe("measuring text", () => {
  it("finds wide letters wider than narrow ones, and breaks lines at spaces", () => {
    const s = { font: "Inter" as const, size: 10 };
    expect(textWidth("WWWW", s)).toBeGreaterThan(textWidth("iiii", s) * 2);
    const word = textWidth("Labour", s);
    expect(lineCount("Labour Labour Labour", word * 2 + 5, s)).toBe(2);
    expect(lineCount("", 100, s)).toBe(0);
  });

  it("breaks a word too long for the box inside the word", () => {
    const s = { font: "Manrope" as const, size: 10 };
    expect(lineCount("x".repeat(40), textWidth("x".repeat(10), s), s)).toBe(4);
  });
});
