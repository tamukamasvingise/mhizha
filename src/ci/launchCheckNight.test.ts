// The launch check's switch between light and dark, run for real against a
// stand-in `adb`: a phone kept in a folder, which takes the new mode at once,
// after some restarts, or never. The emulator run itself is in GitHub Actions.
import { spawnSync } from "node:child_process";
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { deflateSync } from "node:zlib";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { PYTHON } from "./python";

const root = join(__dirname, "..", "..");
const script = readFileSync(join(root, "scripts/ci/launch-check.sh"), "utf8");
const library = join(root, "scripts/ci/adb-lib.sh");

// RESTARTS is how many restarts the mode needs; `never` keeps the phone as it
// was. For a moment after `adb reboot` the old system still answers, as on a
// real phone. BOOTS=no is a phone that does not come back.
// BLIND is how many times the boot ID can't be read before a restart.
const ADB = `#!/usr/bin/env bash
cd "$PHONE" || exit 1
echo "$*" >> calls
up() { case "$2" in *boot_id*) printf 'boot-%s\\r\\n' "$1" ;; esac; printf '1\\r\\n'; }
settle() { if [ "$RESTARTS" != never ] && [ "$(cat boots)" -ge "$RESTARTS" ]; then cat asked > mode; fi; }
case "$*" in
  'shell settings put secure ui_night_mode 2') echo yes > asked ;;
  'shell settings put secure ui_night_mode 1') echo no > asked ;;
  'shell cmd uimode night yes' | 'shell cmd uimode night no') settle ;;
  'shell cmd uimode night') printf 'Night mode: %s\\r\\n' "$(cat mode)" ;;
  reboot) echo 2 > lingering ;;
  *sys.boot_completed*)
    left=$(cat lingering)
    if [ "$left" -gt 0 ]; then
      echo $((left - 1)) > lingering
      [ "$left" -eq 1 ] && echo $(($(cat boots) + 1)) > boots && settle
      up "$(($(cat boots) - (left == 1)))" "$*"
    elif [ "$BOOTS" = no ]; then exit 1
    else up "$(cat boots)" "$*"; fi ;;
  *boot_id*)
    blind=$(cat blind)
    [ "$blind" -gt 0 ] && echo $((blind - 1)) > blind && exit 1
    printf 'boot-%s\\r\\n' "$(cat boots)" ;;
esac
exit 0
`;

/** A one-colour 720 x 1280 screenshot. */
function screenshot(grey: number): Buffer {
  const chunk = (type: string, data: Buffer) => {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    return Buffer.concat([length, Buffer.from(type), data, Buffer.alloc(4)]);
  };
  const size = Buffer.alloc(13);
  size.writeUInt32BE(720, 0);
  size.writeUInt32BE(1280, 4);
  size.set([8, 6, 0, 0, 0], 8);
  const row = Buffer.concat([Buffer.from([0]), Buffer.alloc(720 * 4, grey)]);
  const pixels = deflateSync(
    Buffer.concat(Array.from({ length: 1280 }, () => row)),
  );
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", size),
    chunk("IDAT", pixels),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

describe("switching the phone between light and dark", () => {
  let dir: string;
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "launch-check-"));
  });
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  /** Switch the stand-in phone to a mode, then check a page of that colour, as the launch check does. */
  function run(
    mode: "light" | "dark",
    phone: { restarts: string; page: number; boots?: "no"; blind?: number },
  ) {
    const bin = join(dir, "bin");
    const state = join(dir, "phone");
    const out = join(dir, "results");
    for (const d of [bin, state, out]) mkdirSync(d);
    for (const [name, text] of [
      ["adb", ADB],
      ["sleep", "#!/bin/sh\nexit 0\n"],
    ] as const) {
      writeFileSync(join(bin, name), text);
      chmodSync(join(bin, name), 0o755);
    }
    const was = mode === "dark" ? "no" : "yes";
    for (const [name, text] of [
      ["mode", was],
      ["asked", was],
      ["boots", "0"],
      ["lingering", "0"],
      ["blind", phone.blind ?? 0],
      ["calls", ""],
    ] as const)
      writeFileSync(join(state, name), `${text}\n`);
    writeFileSync(join(out, `${mode}-home.png`), screenshot(phone.page));
    const drive = `OUT="$1" SUMMARY="$1/summary.md" PKG=mhizha.test FAILED=0\nsource "${library}"\nset_night ${mode}\npage_is ${mode}-home ${mode}\npass "the next check still runs"\nexit $FAILED\n`;
    const result = spawnSync(
      "bash",
      ["-uo", "pipefail", "-c", drive, "launch-check", out],
      {
        encoding: "utf8",
        timeout: 60_000,
        env: {
          ...process.env,
          PATH: `${bin}${delimiter}${process.env.PATH}`,
          PYTHON,
          PHONE: state,
          RESTARTS: phone.restarts,
          RESTART_TRIES: "20",
          BOOTS: phone.boots ?? "yes",
        },
      },
    );
    return {
      status: result.status,
      summary: readFileSync(join(out, "summary.md"), "utf8"),
      restarts: readFileSync(join(state, "calls"), "utf8")
        .split("\n")
        .filter((c) => c === "reboot").length,
    };
  }

  it("says the phone switched, and checks the colour, when it switches at once", () => {
    const r = run("dark", { restarts: "0", page: 18 });
    expect(r.summary).toContain(
      "- PASS: dark: the phone switched to dark mode",
    );
    expect(r.summary).toContain("- PASS: dark: page is dark");
    expect(r.summary).toContain("Night mode: yes");
    expect(r).toMatchObject({ status: 0, restarts: 0 });
  });

  it("restarts the phone when it does not switch at once, and waits for the new start", () => {
    const r = run("dark", { restarts: "1", page: 18 });
    expect(r.summary).toContain(
      "- PASS: dark: the phone switched to dark mode",
    );
    expect(r.summary).toContain("- PASS: dark: page is dark");
    expect(r).toMatchObject({ status: 0, restarts: 1 });
  });

  it("tries one more restart when the phone comes back in the wrong mode", () => {
    const r = run("dark", { restarts: "2", page: 18 });
    expect(r.summary).toContain(
      "- PASS: dark: the phone switched to dark mode",
    );
    expect(r.summary).toContain("- PASS: dark: page is dark");
    expect(r).toMatchObject({ status: 0, restarts: 2 });
  });

  it.each([
    ["dark", 246],
    ["light", 18],
  ] as const)(
    "fails once, naming the cause, when the phone never switches to %s",
    (mode, page) => {
      const r = run(mode, { restarts: "never", page });
      expect(r.summary.match(/FAIL: .*/g)).toEqual([
        `FAIL: ${mode}: the phone switched to ${mode} mode**`,
      ]);
      expect(r.summary).toContain(
        `- SKIPPED: ${mode}: page colour follows the phone`,
      );
      expect(r.summary).toContain("- PASS: the next check still runs");
      expect(r).toMatchObject({ status: 1, restarts: 2 });
    },
  );

  it("stops waiting for a phone that does not come back", () => {
    const r = run("dark", { restarts: "never", page: 246, boots: "no" });
    expect(r.summary.match(/FAIL: .*/g)).toEqual([
      "FAIL: dark: the phone switched to dark mode**",
    ]);
    expect(r.status).toBe(1);
  });

  it("does not take the old system for a restarted one when the boot ID could not be read at first", () => {
    const r = run("dark", { restarts: "1", page: 18, blind: 2 });
    expect(r.summary).toContain(
      "- PASS: dark: the phone switched to dark mode",
    );
    expect(r).toMatchObject({ status: 0, restarts: 1 });
  });

  it("does not restart a phone whose boot ID can never be read, and fails with the named reason", () => {
    const r = run("dark", { restarts: "1", page: 246, blind: 1_000 });
    expect(r.summary.match(/FAIL: .*/g)).toEqual([
      "FAIL: dark: the phone switched to dark mode**",
    ]);
    expect(r).toMatchObject({ status: 1, restarts: 0 });
  });

  it("still fails a page of the wrong colour once the phone has switched", () => {
    const r = run("dark", { restarts: "0", page: 246 });
    expect(r.summary.match(/FAIL: .*/g)).toEqual([
      "FAIL: dark: page colour follows the phone (got 246 246 246)**",
    ]);
    expect(r.status).toBe(1);
  });

  it("checks the light phone the same way", () => {
    const r = run("light", { restarts: "0", page: 246 });
    expect(r.summary).toContain(
      "- PASS: light: the phone switched to light mode",
    );
    expect(r.summary).toContain("- PASS: light: page is light");
    expect(r).toMatchObject({ status: 0, restarts: 0 });
  });

  it("is what the launch check does at the start of each mode, before the page colour", () => {
    const modes = script.slice(script.indexOf("for mode in light dark; do"));
    expect(modes).toMatch(
      /^for mode in light dark; do\n {2}set_night "\$mode"\n/,
    );
    expect(modes).toContain('page_is "$mode-home" "$mode"');
    expect(script.trimEnd().endsWith("exit $FAILED")).toBe(true);
  });
});
