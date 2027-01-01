// Release helpers for .github/workflows/release.yml and pages.yml (ticket 23).
//   node scripts/release.mjs version <tag>            prints the version of a v* tag; fails unless it is package.json's
//   node scripts/release.mjs notes <version> <sha256> [<older sha256>]
//                                                     prints the draft release notes, with the checksums
//                                                     of mhizha.apk and mhizha-older-phones.apk
//   node scripts/release.mjs check <notes file>       fails unless every line of today's release checklist is ticked
//   node scripts/release.mjs published <notes file>   the Site check: fails unless the notes' own checklist
//                                                     is there, has a box, and every box is ticked (ticket 18)
import { readFileSync } from "node:fs";
import { changesIn } from "../src/release/changes.ts";
import { releaseChecklist } from "../src/release/checklist.ts";
import {
  releaseNotes,
  uncheckedItems,
  uncheckedOwnItems,
} from "../src/release/render.ts";

const [command, ...args] = process.argv.slice(2);

if (command === "version") {
  const { version } = JSON.parse(
    readFileSync(new URL("../package.json", import.meta.url), "utf8"),
  );
  if (args[0] !== `v${version}`)
    fail(
      `The tag ${args[0]} does not match the version in package.json (${version}). Tag v${version}, or change package.json first.`,
    );
  console.log(version);
} else if (command === "notes") {
  const [version, checksum, olderChecksum] = args;
  const notes = changesIn(version ?? "");
  if (notes.length === 0)
    fail(
      `No notes for ${version} in src/release/changes.ts. Add what changed first.`,
    );
  if (!/^[0-9a-f]{64}$/.test(checksum ?? ""))
    fail(`Not a SHA-256 checksum: ${checksum}`);
  if (olderChecksum !== undefined && !/^[0-9a-f]{64}$/.test(olderChecksum))
    fail(`Not a SHA-256 checksum: ${olderChecksum}`);
  process.stdout.write(
    releaseNotes({
      version,
      notes,
      checklist: releaseChecklist,
      checksum,
      olderChecksum,
    }),
  );
} else if (command === "check") {
  const missing = uncheckedItems(
    readFileSync(args[0], "utf8"),
    releaseChecklist,
  );
  if (missing.length)
    fail(
      `Not ticked: ${missing.join("; ")}. Tick each line of the release checklist after checking it on the phone.`,
    );
  console.log("Every release checklist box is ticked.");
} else if (command === "published") {
  const missing = uncheckedOwnItems(readFileSync(args[0], "utf8"));
  if (missing.length)
    fail(
      `Not ticked: ${missing.join("; ")}. Tick each line of the release checklist after checking it on the phone.`,
    );
  console.log("Every box of this release’s own checklist is ticked.");
} else {
  fail(
    "Usage: node scripts/release.mjs version <tag> | notes <version> <sha256> [<older sha256>] | check <notes file> | published <notes file>",
  );
}

function fail(message) {
  console.error(message);
  process.exit(1);
}
