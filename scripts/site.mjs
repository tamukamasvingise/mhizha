// Builds the GitHub Pages site (ticket 23) into a folder.
// Usage: node scripts/site.mjs <out folder> [<version> <sha256 of mhizha.apk> [<sha256 of mhizha-older-phones.apk>]]
// The version and checksums are the latest published release's; leave them out
// before the first release. A release made before ticket 10 has no older-phones APK. Loads the app's own Help, tokens and notes as
// TypeScript (Node strips the types), so the site and the app never differ.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chevronSvg } from "../src/brand/mark.ts";
import { help, tutorials } from "../src/help/help.ts";
import { changesIn } from "../src/release/changes.ts";
import { sitePage, versionFile } from "../src/release/render.ts";
import { radius, size, space, themes, type } from "../src/ui/tokens.ts";

const [out, version, checksum, olderChecksum] = process.argv.slice(2);
if (!out)
  fail("Usage: node scripts/site.mjs <out folder> [<version> <sha256>]");
if (version && !/^\d+\.\d+\.\d+$/.test(version))
  fail(`Not a version: ${version}`);
if (version && !/^[0-9a-f]{64}$/.test(checksum ?? ""))
  fail(`Not a SHA-256 checksum: ${checksum}`);
if (olderChecksum && !/^[0-9a-f]{64}$/.test(olderChecksum))
  fail(`Not a SHA-256 checksum: ${olderChecksum}`);

const release = version
  ? { version, checksum, ...(olderChecksum ? { olderChecksum } : {}) }
  : null;
mkdirSync(out, { recursive: true });
writeFileSync(
  join(out, "index.html"),
  sitePage({
    release,
    notes: version ? changesIn(version) : [],
    tutorials,
    help,
    tokens: { themes, space, radius, type, size },
    mark: chevronSvg,
  }),
);
if (release) writeFileSync(join(out, "version.json"), versionFile(version));
writeFileSync(join(out, ".nojekyll"), "");
console.log(
  `Site built in ${out}${release ? ` for Mhizha ${version}` : " (no release yet)"}`,
);

function fail(message) {
  console.error(message);
  process.exit(1);
}
