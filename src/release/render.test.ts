import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { help, tutorials } from "../help/help";
import { chevronSvg } from "../brand/mark";
import { radius, size, space, themes, type } from "../ui/tokens";
import { parseVersionFile, SITE_URL } from "../updates/site";
import { changes, changesIn } from "./changes";
import { releaseChecklist } from "./checklist";
import {
  DOWNLOAD_URL,
  OLDER_PHONES_URL,
  SITE,
  releaseNotes,
  sitePage,
  uncheckedItems,
  versionFile,
  type SiteData,
} from "./render";

const pkg = createRequire(import.meta.url)("../../package.json") as {
  version: string;
};
const CHECKSUM = "a".repeat(64);
const OLDER = "c".repeat(64);

describe("what changed", () => {
  it("has notes for the version in package.json, so a release cannot go out without them", () => {
    expect(changesIn(pkg.version).length).toBeGreaterThan(0);
  });

  it("lists each version once, newest first", () => {
    const versions = changes.map((c) => c.version);
    expect(new Set(versions).size).toBe(versions.length);
    expect(versions[0]).toBe(pkg.version);
  });
});

describe("the release notes", () => {
  const notes = releaseNotes({
    version: "1.2.0",
    notes: ["Faster PDFs."],
    checklist: releaseChecklist,
    checksum: CHECKSUM,
    olderChecksum: OLDER,
  });

  it("say what changed and give the checksum of each APK", () => {
    expect(notes).toContain("- Faster PDFs.");
    expect(notes).toContain(`SHA-256 of mhizha.apk: \`${CHECKSUM}\``);
    expect(notes).toContain(`SHA-256 of mhizha-older-phones.apk: \`${OLDER}\``);
  });

  it("say which phones each APK is for", () => {
    expect(notes).toContain(
      "mhizha.apk is for most phones (64-bit, arm64-v8a)",
    );
    expect(notes).toContain(
      "mhizha-older-phones.apk is for older phones (32-bit, armeabi-v7a)",
    );
  });

  it("carry the S22 checklist, unticked until the owner checks each line on the phone", () => {
    for (const title of [
      "Install over the previous version",
      "App lock",
      "Backup through the Share menu",
      "Copies to a folder",
      "Reminders",
    ]) {
      expect(notes).toMatch(new RegExp(`^- \\[ \\] \\*\\*${title}\\*\\*`, "m"));
    }
    expect(uncheckedItems(notes, releaseChecklist)).toEqual([
      "Install over the previous version",
      "App lock",
      "Backup through the Share menu",
      "Copies to a folder",
      "Reminders",
    ]);
  });

  it("count as ticked only when every checklist box is ticked", () => {
    const ticked = notes.replace(/- \[ \]/g, "- [x]");
    expect(uncheckedItems(ticked, releaseChecklist)).toEqual([]);
    expect(
      uncheckedItems(
        ticked.replace("- [x] **App lock**", "- [ ] **App lock**"),
        releaseChecklist,
      ),
    ).toEqual(["App lock"]);
  });

  it("count as unticked when the checklist was deleted from them", () => {
    expect(
      uncheckedItems("## What changed\n\n- Faster PDFs.\n", releaseChecklist),
    ).toEqual(["the release checklist is missing"]);
  });

  it("count a checklist line deleted from them as unticked", () => {
    const ticked = notes.replace(/- \[ \]/g, "- [x]");
    const withoutLock = ticked
      .split("\n")
      .filter((l) => !l.includes("**App lock**"))
      .join("\n");
    expect(uncheckedItems(withoutLock, releaseChecklist)).toEqual(["App lock"]);
  });
});

describe("the version file", () => {
  it("is published on the site the app checks", () => {
    expect(SITE).toBe(SITE_URL);
  });

  it("is one the app’s update check reads", () => {
    expect(parseVersionFile(versionFile("1.2.0"))).toEqual({
      version: "1.2.0",
    });
  });
});

const data: SiteData = {
  release: { version: "1.2.0", checksum: CHECKSUM, olderChecksum: OLDER },
  notes: ["Faster PDFs."],
  tutorials,
  help,
  tokens: { themes, space, radius, type, size },
  mark: chevronSvg,
};

describe("the site", () => {
  const page = sitePage(data);
  const at = (text: string) => {
    const i = page.indexOf(text);
    expect(i, text).toBeGreaterThanOrEqual(0);
    return i;
  };

  it("has a Download Mhizha button straight to the latest release, with the checksum beside it", () => {
    expect(DOWNLOAD_URL).toBe(
      "https://github.com/tamukamasvingise/mhizha/releases/latest/download/mhizha.apk",
    );
    expect(page).toMatch(
      new RegExp(
        `<a class="button" href="${DOWNLOAD_URL}"[^>]*>Download Mhizha 1.2</a>`,
      ),
    );
    expect(page).toContain(CHECKSUM);
  });

  it("offers the APK for older phones beside it, with its own checksum", () => {
    expect(OLDER_PHONES_URL).toBe(
      "https://github.com/tamukamasvingise/mhizha/releases/latest/download/mhizha-older-phones.apk",
    );
    expect(page).toContain(
      `<a href="${OLDER_PHONES_URL}">the version for older phones</a>`,
    );
    expect(page).toContain(OLDER);
    expect(page).not.toContain("40 MB");
  });

  it("offers no older-phones link for a release made before there was one", () => {
    const one = sitePage({
      ...data,
      release: { version: "1.0.0", checksum: CHECKSUM },
    });
    expect(one).toContain(DOWNLOAD_URL);
    expect(one).not.toContain(OLDER_PHONES_URL);
  });

  it("shows the install guide before the download: Auto Blocker off, install, open once, back on", () => {
    const off = at("Turn Auto Blocker off");
    const download = at(">Download Mhizha 1.2<");
    const allow = at("allow your browser to install apps");
    const open = at("Open Mhizha once");
    const on = at("Turn Auto Blocker back on");
    expect(off).toBeLessThan(download);
    expect(download).toBeLessThan(allow);
    expect(allow).toBeLessThan(open);
    expect(open).toBeLessThan(on);
  });

  it("says an update installs the same way, over the old version, after a Backup", () => {
    expect(page).toContain("Make a Backup first");
    expect(page).toContain("over the old version");
  });

  it("carries every tutorial from Help, word for word", () => {
    for (const t of tutorials) {
      expect(page).toContain(`>${t.title}<`);
      for (const step of t.steps) expect(page).toContain(step);
    }
  });

  it("says what to do if the key ever changes", () => {
    const key = help.find((h) => h.id === "new-key")!;
    expect(page).toContain(key.title);
    for (const step of key.steps) expect(page).toContain(step);
  });

  it("warns that GitHub issues are public", () => {
    expect(page).toContain("GitHub issues are public");
  });

  it("takes its colours from the app’s tokens, for light and dark", () => {
    expect(page).toContain(`--primary: ${themes.light.primary}`);
    expect(page).toContain(`--primary: ${themes.dark.primary}`);
    expect(page).toContain("@media (prefers-color-scheme: dark)");
  });

  it("escapes text, so nothing in the notes becomes markup", () => {
    expect(sitePage({ ...data, notes: ["<b>bold</b> & more"] })).toContain(
      "&lt;b&gt;bold&lt;/b&gt; &amp; more",
    );
  });

  it("before the first release, says so instead of offering a download", () => {
    const none = sitePage({ ...data, release: null });
    expect(none).not.toContain(DOWNLOAD_URL);
    expect(none).toContain("The first version is not out yet.");
  });
});
