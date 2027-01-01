import { copyFileSync, existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { steps } from "../db";
import {
  makeLargeSample,
  makeSample,
  sampleFor,
  savedSamples,
  upgradeSaved,
} from "./samples";

const latest = steps.at(-1)!.to;
const temp = () => mkdtempSync(join(tmpdir(), "mhizha-sample-"));

/** A sample made by today's code, at the latest database version. */
function madeNow(): string {
  const file = join(temp(), "sample.db");
  makeSample(file, "1.0.0");
  return file;
}

/** Upgrades a copy, so a saved sample is never changed. */
function upgradeCopy(file: string, more = steps) {
  const copy = join(temp(), "copy.db");
  copyFileSync(file, copy);
  return upgradeSaved(copy, more);
}

describe("the sample database of invented records", () => {
  it("opens at the latest version, keeps every record and passes every check", () => {
    const result = upgradeCopy(madeNow());
    expect(result).toMatchObject({
      from: latest,
      to: latest,
      missing: [],
      failedChecks: [],
    });
    expect(result.records).toBeGreaterThan(20);
  });

  it("tells when an upgrade step loses records", () => {
    const losesBackups = {
      to: latest + 1,
      name: "loses backups",
      run: (ctx: { exec(sql: string): void }) =>
        ctx.exec("ALTER TABLE backup RENAME TO backup_gone"),
    };
    const result = upgradeCopy(madeNow(), [...steps, losesBackups]);
    expect(result.to).toBe(latest + 1);
    expect(result.missing).toEqual([
      expect.stringMatching(/^backup [0-9a-f-]{36}$/),
    ]);
  });
});

describe("every saved sample, one per release", () => {
  const saved = savedSamples();
  if (saved.length === 0) it.todo("no release has saved a sample yet");
  for (const file of saved) {
    it(`${file} upgrades to the current version and keeps every record`, () => {
      expect(upgradeCopy(file)).toMatchObject({
        to: latest,
        missing: [],
        failedChecks: [],
      });
    });
  }
});

// The release workflow sets MHIZHA_RELEASE_VERSION: a tag needs its sample
// saved (`pnpm sample-db`) and committed, made at the latest database version.
const releasing = process.env.MHIZHA_RELEASE_VERSION;
describe.runIf(releasing)(`the release ${releasing}`, () => {
  it("saved its sample at the latest database version", () => {
    const file = sampleFor(releasing!);
    expect(existsSync(file), `${file} is committed (run pnpm sample-db)`).toBe(
      true,
    );
    expect(upgradeCopy(file).from).toBe(latest);
  });
});

// `pnpm sample-db` sets MHIZHA_SAVE_SAMPLE to the version being released.
const saving = process.env.MHIZHA_SAVE_SAMPLE;
describe.runIf(saving)("saving the sample for a release", () => {
  it(`saves ${saving}`, () => {
    const file = sampleFor(saving!);
    expect(
      existsSync(file),
      `${file} is already saved; a release's sample is never replaced`,
    ).toBe(false);
    makeSample(file, saving!);
    expect(upgradeCopy(file)).toMatchObject({
      from: latest,
      missing: [],
      failedChecks: [],
    });
  });
});

// `pnpm sample-db --large <file>` sets MHIZHA_LARGE_SAMPLE to the file to make.
const large = process.env.MHIZHA_LARGE_SAMPLE;
describe.runIf(large)("making the large sample", () => {
  it(`makes ${large} and times the busy screens over it`, () => {
    const times = makeLargeSample(large!);
    process.stdout.write(["", ...times, ""].join("\n"));
    expect(upgradeSaved(large!)).toMatchObject({
      missing: [],
      failedChecks: [],
    });
  }, 600_000);
});
