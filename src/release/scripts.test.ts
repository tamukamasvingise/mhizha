// The scripts the release and Pages workflows run, run here the same way.
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { tutorials } from "../help/help";
import { parseVersionFile } from "../updates/site";

const ROOT = resolve(__dirname, "../..");
const CHECKSUM = "b".repeat(64);
const temp = () => mkdtempSync(join(tmpdir(), "mhizha-release-"));

function node(script: string, ...args: string[]) {
  // As package.json's scripts run them: the app's .ts files load as ES modules.
  const r = spawnSync(
    process.execPath,
    [
      "--disable-warning=MODULE_TYPELESS_PACKAGE_JSON",
      join(ROOT, "scripts", script),
      ...args,
    ],
    { cwd: ROOT, encoding: "utf8" },
  );
  return { code: r.status, out: r.stdout, err: r.stderr };
}

describe("scripts/site.mjs", () => {
  it("builds the site and its version file for the latest release", () => {
    const out = temp();
    const r = node("site.mjs", out, "1.0.0", CHECKSUM);
    expect(r.code, r.err).toBe(0);
    const page = readFileSync(join(out, "index.html"), "utf8");
    expect(page).toContain(">Download Mhizha 1.0<");
    expect(page).toContain(CHECKSUM);
    expect(page).toContain(tutorials[0]!.steps[0]);
    expect(
      parseVersionFile(readFileSync(join(out, "version.json"), "utf8")),
    ).toEqual({ version: "1.0.0" });
    expect(existsSync(join(out, ".nojekyll"))).toBe(true);
  });

  it("links the APK for older phones when its checksum is given", () => {
    const out = temp();
    const r = node("site.mjs", out, "1.1.0", CHECKSUM, "c".repeat(64));
    expect(r.code, r.err).toBe(0);
    const page = readFileSync(join(out, "index.html"), "utf8");
    expect(page).toContain("mhizha-older-phones.apk");
    expect(page).toContain("c".repeat(64));
  });

  it("before the first release, builds the site with no version file", () => {
    const out = temp();
    expect(node("site.mjs", out).code).toBe(0);
    expect(readFileSync(join(out, "index.html"), "utf8")).toContain(
      "The first version is not out yet.",
    );
    expect(existsSync(join(out, "version.json"))).toBe(false);
  });

  it("refuses a checksum that is not a SHA-256", () => {
    expect(node("site.mjs", temp(), "1.0.0", "not-a-checksum").code).not.toBe(
      0,
    );
    expect(
      node("site.mjs", temp(), "1.0.0", CHECKSUM, "not-a-checksum").code,
    ).not.toBe(0);
  });
});

describe("scripts/release.mjs", () => {
  it("writes the release notes for a version, with its changes and checksum", () => {
    const r = node("release.mjs", "notes", "1.0.0", CHECKSUM);
    expect(r.code).toBe(0);
    expect(r.out).toContain("## What changed in 1.0");
    expect(r.out).toContain("- The first version of Mhizha.");
    expect(r.out).toContain(CHECKSUM);
    expect(r.out).toContain("- [ ] **App lock**");
  });

  it("gives the checksum of the APK for older phones when it is passed", () => {
    const r = node("release.mjs", "notes", "1.0.0", CHECKSUM, "c".repeat(64));
    expect(r.code, r.err).toBe(0);
    expect(r.out).toContain(
      `SHA-256 of mhizha-older-phones.apk: \`${"c".repeat(64)}\``,
    );
    expect(
      node("release.mjs", "notes", "1.0.0", CHECKSUM, "nope").code,
    ).not.toBe(0);
  });

  it("refuses notes for a version with no entry in what changed", () => {
    const r = node("release.mjs", "notes", "9.9.9", CHECKSUM);
    expect(r.code).not.toBe(0);
    expect(r.err).toContain("src/release/changes.ts");
  });

  it("checks published notes: fails while a box is unticked, passes once all are", () => {
    const notes = node("release.mjs", "notes", "1.0.0", CHECKSUM).out;
    const file = join(temp(), "body.md");
    writeFileSync(file, notes);
    const unticked = node("release.mjs", "check", file);
    expect(unticked.code).not.toBe(0);
    expect(unticked.err).toContain(
      "Not ticked: Install over the previous version",
    );
    writeFileSync(file, notes.replace(/- \[ \]/g, "- [x]"));
    expect(node("release.mjs", "check", file).code).toBe(0);
  });

  it("passes a published release whose own checklist is all ticked, even when today’s checklist has more lines", () => {
    const notes = node("release.mjs", "notes", "1.0.0", CHECKSUM).out.replace(
      /- \[ \]/g,
      "- [x]",
    );
    const older = notes
      .split("\n")
      .filter((l) => !l.includes("**Copies to a folder**"))
      .join("\n");
    const file = join(temp(), "body.md");
    writeFileSync(file, older);
    expect(node("release.mjs", "check", file).code).not.toBe(0);
    const r = node("release.mjs", "published", file);
    expect(r.code, r.err).toBe(0);
  });

  it("fails a published release with an unticked box, no boxes or no checklist", () => {
    const notes = node("release.mjs", "notes", "1.0.0", CHECKSUM).out.replace(
      /- \[ \]/g,
      "- [x]",
    );
    const file = join(temp(), "body.md");
    writeFileSync(
      file,
      notes.replace("- [x] **App lock**", "- [ ] **App lock**"),
    );
    const unticked = node("release.mjs", "published", file);
    expect(unticked.code).not.toBe(0);
    expect(unticked.err).toContain("Not ticked: App lock");
    writeFileSync(
      file,
      notes
        .split("\n")
        .filter((l) => !l.startsWith("- [x]"))
        .join("\n"),
    );
    expect(node("release.mjs", "published", file).err).toContain(
      "the release checklist has no boxes",
    );
    writeFileSync(
      file,
      "## What changed in 1.0\n\n- The first version of Mhizha.\n",
    );
    const none = node("release.mjs", "published", file);
    expect(none.code).not.toBe(0);
    expect(none.err).toContain("the release checklist is missing");
  });

  it("tells the version of a tag, and refuses a tag that does not match package.json", () => {
    const version = (
      JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")) as {
        version: string;
      }
    ).version;
    const ok = node("release.mjs", "version", `v${version}`);
    expect([ok.code, ok.out.trim()]).toEqual([0, version]);
    const bad = node("release.mjs", "version", "v0.0.1");
    expect(bad.code).not.toBe(0);
    expect(bad.err).toContain("package.json");
  });
});
