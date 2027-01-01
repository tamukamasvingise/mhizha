// The launch check's last step: the tab names at the largest text and display
// size. Its judging is run on sample screens, and the whole step against a
// stand-in `adb`. The emulator run itself is in GitHub Actions.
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
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { lineHeight, type } from "../ui/tokens";
import { PYTHON } from "./python";

const ci = join(__dirname, "..", "..", "scripts/ci");
const NAMES = ["Home", "Customers", "Documents", "Money"];
const DENSITY = 360;
/** One line of a tab name, in pixels, as large as it grows (1.3 times). */
const LINE = Math.round((lineHeight(type.s) * 1.3 * DENSITY) / 160);

type Box = { left?: number; top?: number; width?: number; height?: number };
/** A 720 x 1280 screen as uiautomator dumps it: each tab with its name inside, changed by `change`; null leaves the name out. */
function tree(change: Record<string, Box | null> = {}): string {
  const tabs = NAMES.map((name, i) => {
    const box = change[name];
    const {
      left = i * 180 + 10,
      top = 1150,
      width = 160,
      height = LINE,
    } = box ?? {};
    const text =
      box === null
        ? ""
        : `<node text="${name}" class="android.widget.TextView" content-desc="" bounds="[${left},${top}][${left + width},${top + height}]" />`;
    return `<node text="" class="android.view.ViewGroup" content-desc="${name}" bounds="[${i * 180},1120][${i * 180 + 180},1280]">${text}</node>`;
  });
  return `<?xml version='1.0' encoding='UTF-8' standalone='yes' ?><hierarchy rotation="0"><node text="" content-desc="" bounds="[0,0][720,1280]"><node text="Customers owe you" content-desc="" bounds="[32,200][500,240]" />${tabs.join("")}</node></hierarchy>`;
}

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "tab-names-"));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe("judging the tab names", () => {
  function judge(xml: string) {
    writeFileSync(join(dir, "ui.xml"), xml);
    const r = spawnSync(
      PYTHON,
      [
        "-I",
        join(ci, "tab_names.py"),
        join(dir, "ui.xml"),
        String(DENSITY),
        "720",
        "1280",
      ],
      { encoding: "utf8" },
    );
    return { ok: r.status === 0, said: r.stdout.trim() };
  }

  it("passes four names, each on one line inside the screen", () => {
    expect(judge(tree())).toEqual({ ok: true, said: "" });
  });

  it("fails a name that wraps onto two lines, naming it", () => {
    expect(judge(tree({ Customers: { height: LINE * 2 } }))).toEqual({
      ok: false,
      said: `Customers is ${LINE * 2} px high, more than one line`,
    });
  });

  it("fails a name that is missing", () => {
    expect(judge(tree({ Money: null }))).toEqual({
      ok: false,
      said: "Money is not there",
    });
  });

  it.each([
    ["below the screen", { top: 1260 }],
    ["past its right edge", { left: 600 }],
    ["squeezed to nothing", { width: 0 }],
  ])("fails a name %s", (_, box) => {
    expect(judge(tree({ Money: box }))).toEqual({
      ok: false,
      said: "Money is not inside the screen",
    });
  });

  it("fails a screen that could not be read", () => {
    expect(judge("<none/>").ok).toBe(false);
    expect(judge("").ok).toBe(false);
  });
});

describe("the step in the launch check", () => {
  // Settings are kept in files; STUCK keeps the text size as it was.
  const ADB = `#!/usr/bin/env bash
cd "$PHONE" || exit 1
echo "$*" >> calls
case "$*" in
  'shell getprop ro.build.version.sdk') printf '%s\\r\\n' "$API" ;;
  'shell wm size') printf 'Physical size: 720x1280\\r\\n' ;;
  'shell wm density') printf 'Physical density: 320\\r\\n'; [ -s density ] && printf 'Override density: %s\\r\\n' "$(cat density)" ;;
  'shell wm density reset') : > density ;;
  'shell wm density '*) echo "\${4}" > density ;;
  'shell settings get system font_scale') printf '%s\\r\\n' "$(cat font)" ;;
  'shell settings put system font_scale '*) [ "$STUCK" = yes ] || echo "\${6}" > font ;;
  'shell settings delete system font_scale') echo null > font ;;
  'shell cat /sdcard/ui.xml') cat ui.xml ;;
  'pull /sdcard/ui.xml '*) cp ui.xml "$3"; echo "$(cat font) $(cat density)" > captured-at ;;
esac
exit 0
`;

  function run(
    o: {
      api?: string;
      xml?: string;
      font?: string;
      stuck?: boolean;
      before?: string;
    } = {},
  ) {
    const [bin, state, out] = [
      join(dir, "bin"),
      join(dir, "phone"),
      join(dir, "results"),
    ] as const;
    for (const d of [bin, state, out]) mkdirSync(d);
    for (const [name, text] of [
      ["adb", ADB],
      ["sleep", "#!/bin/sh\nexit 0\n"],
    ] as const) {
      writeFileSync(join(bin, name), text);
      chmodSync(join(bin, name), 0o755);
    }
    for (const [name, text] of [
      ["ui.xml", o.xml ?? tree()],
      ["font", o.font ?? "1.0"],
      ["density", ""],
      ["captured-at", ""],
    ] as const)
      writeFileSync(join(state, name), text);
    const drive = `OUT="$1" SUMMARY="$1/summary.md" PKG=mhizha.test FAILED=0\nsource "${ci}/adb-lib.sh"\n${o.before ?? ""}\ntab_names_at_largest\nexit $FAILED\n`;
    const r = spawnSync(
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
          API: o.api ?? "36",
          STUCK: o.stuck ? "yes" : "no",
          GITHUB_STEP_SUMMARY: "",
        },
      },
    );
    const read = (f: string) => readFileSync(join(state, f), "utf8").trim();
    return {
      status: r.status,
      summary: readFileSync(join(out, "summary.md"), "utf8"),
      at: read("captured-at"),
      after: [read("font"), read("density")],
    };
  }

  it.each([
    ["36", "2.0"],
    ["34", "2.0"],
    ["29", "1.3"],
  ])(
    "on API %s looks at Home with text %s times as large, then puts both sizes back",
    (api, font) => {
      const r = run({ api });
      expect(r.summary).toContain(
        "- PASS: largest text and display: all four tab names on one line",
      );
      expect(r.at).toBe(`${font} 360`);
      expect(r.after).toEqual(["1.0", ""]);
      expect(r.status).toBe(0);
    },
  );

  it("fails when a name wraps, and still puts both sizes back", () => {
    const r = run({ xml: tree({ Documents: { height: LINE * 2 } }) });
    expect(r.summary).toMatch(
      /FAIL: largest text and display: .*Documents is \d+ px high, more than one line/,
    );
    expect(r.after).toEqual(["1.0", ""]);
    expect(r.status).toBe(1);
  });

  it("puts both sizes back when that failure stops the whole run", () => {
    const r = run({
      xml: tree({ Documents: null }),
      before: "STREAK=$((MAX_STREAK - 1))",
    });
    expect(r.summary).toContain("Stopped: ");
    expect(r.after).toEqual(["1.0", ""]);
  });

  it("puts back a text size that was never set", () => {
    expect(run({ font: "null" }).after).toEqual(["null", ""]);
  });

  it("fails, naming the cause, when the phone did not take the sizes", () => {
    const r = run({ stuck: true });
    expect(r.summary).toContain(
      "FAIL: largest text and display: the phone took the sizes",
    );
    expect(r.summary).not.toContain("all four tab names on one line");
  });

  it("is run once, at the end of the launch check", () => {
    const script = readFileSync(join(ci, "launch-check.sh"), "utf8");
    expect(script.match(/^tab_names_at_largest$/gm)).toHaveLength(1);
    expect(script.indexOf("\ntab_names_at_largest\n")).toBeGreaterThan(
      script.indexOf("## Speed on the large sample"),
    );
  });
});
