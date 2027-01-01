// Saves this release's sample database of invented records (ticket 23) to
// src/release/samples/mhizha-<package.json version>.db. Run it just before
// tagging a release, then commit the file. Never replaces a saved sample.
//
// `pnpm sample-db --large <file>` instead makes the large sample (ticket 08,
// about 2,000 Documents) at <file> and prints how long opening Home, opening
// Documents and recording a Payment take over it on this computer. Never commit it.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const large = process.argv.indexOf("--large");
if (large !== -1 && !process.argv[large + 1]) {
  console.error("Usage: pnpm sample-db --large <file>");
  process.exit(1);
}
const { version } = JSON.parse(
  readFileSync(new URL("../package.json", import.meta.url), "utf8"),
);
const env =
  large === -1
    ? { MHIZHA_SAVE_SAMPLE: version }
    : { MHIZHA_LARGE_SAMPLE: resolve(process.argv[large + 1]) };
const r = spawnSync("pnpm", ["vitest", "run", "src/release/samples.test.ts"], {
  stdio: "inherit",
  shell: process.platform === "win32",
  env: { ...process.env, ...env },
});
process.exit(r.status ?? 1);
