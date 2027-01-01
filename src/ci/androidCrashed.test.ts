// The emulator scripts' `fail`, run for real against a stand-in `adb`: a crash
// of Android itself stops the run at once and says so, once.
import { spawnSync } from "node:child_process";
import {
  chmodSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const library = join(__dirname, "..", "..", "scripts/ci/adb-lib.sh");
const ADB = `#!/usr/bin/env bash
case "$*" in
  'logcat -d -b crash') printf '%s\\n' "$CRASH_LOG" ;;
  'shell service check input_method') printf '%s\\r\\n' "$KEYBOARD" ;;
esac
`;

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "android-crashed-"));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

function run(crashLog: string, keyboard: string) {
  writeFileSync(join(dir, "adb"), ADB);
  chmodSync(join(dir, "adb"), 0o755);
  const drive = `OUT="$1" SUMMARY="$1/summary.md" PKG=mhizha.test FAILED=0\nsource "${library}"\nfail "Home shows"\npass "the next check still runs"\nexit $FAILED\n`;
  const r = spawnSync("bash", ["-uo", "pipefail", "-c", drive, "check", dir], {
    encoding: "utf8",
    env: {
      ...process.env,
      PATH: `${dir}:${process.env.PATH}`,
      CRASH_LOG: crashLog,
      KEYBOARD: keyboard,
      GITHUB_STEP_SUMMARY: "",
    },
  });
  return {
    status: r.status,
    summary: readFileSync(join(dir, "summary.md"), "utf8"),
  };
}

const FOUND = "Service input_method: found";

describe("a failed check on the emulator", () => {
  it.each([
    ["its crash log says so", "android.os.DeadSystemException", FOUND],
    ["its keyboard service is gone", "", "Service input_method: not found"],
  ])("stops the run when Android itself crashed: %s", (_, log, keyboard) => {
    const r = run(log, keyboard);
    expect(r.status).toBe(1);
    expect(r.summary).toContain("Stopped: Android crashed.");
    expect(r.summary).not.toContain("the next check still runs");
  });

  it.each([
    [
      "only the app crashed",
      "FATAL EXCEPTION: main\nProcess: mhizha.test",
      FOUND,
    ],
    ["the phone does not answer", "", ""],
  ])("carries on when %s", (_, log, keyboard) => {
    const r = run(log, keyboard);
    expect(r.status).toBe(1);
    expect(r.summary).not.toContain("Android crashed");
    expect(r.summary).toContain("- PASS: the next check still runs");
  });
});
