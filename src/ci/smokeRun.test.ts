// The emulator smoke run (spec section 14): which runs start it, on which
// emulators, and that it needs no tool beyond adb. The run itself only runs
// in GitHub Actions; these checks keep its wiring from drifting.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(__dirname, "..", "..");
const read = (path: string) => readFileSync(join(root, path), "utf8");

/** The lines of one top-level job in ci.yml, up to the next job. */
function job(name: string): string {
  const lines = read(".github/workflows/ci.yml").split("\n");
  const start = lines.indexOf(`  ${name}:`);
  if (start < 0) return "";
  const end = lines.findIndex(
    (l, i) => i > start && /^ {2}[a-z][\w-]*:\s*$/.test(l),
  );
  return lines.slice(start, end < 0 ? undefined : end).join("\n");
}

describe("the emulator smoke run", () => {
  const smoke = job("smoke");

  it("runs on pull requests to main, release tags and a manual run, not on every push", () => {
    const when = smoke.match(/^ {4}if: (.*)$/m)?.[1] ?? "";
    expect(when).toContain(
      "github.event_name == 'pull_request' && github.base_ref == 'main'",
    );
    expect(when).toContain("startsWith(github.ref, 'refs/tags/v')");
    expect(when).toContain("github.event_name == 'workflow_dispatch'");
    expect(when).not.toContain("'push'");
  });

  it("runs on Android 10 with 2 GB and on the current Android", () => {
    expect(smoke).toMatch(/api: 29\s+ram: 2048M/);
    expect(smoke).toMatch(/api: 36\s+ram: \d+M/);
  });

  it("starts the smoke script on the test APK", () => {
    expect(smoke).toContain("needs: apk");
    expect(smoke).toContain("bash scripts/ci/smoke-run.sh apk/mhizha-test.apk");
  });

  it("installs no tool: every step is checkout, the APK, the emulator or uploading results", () => {
    const uses = [...smoke.matchAll(/uses: ([\w./-]+)@/g)].map((m) => m[1]);
    expect(new Set(uses)).toEqual(
      new Set([
        "actions/checkout",
        "actions/download-artifact",
        "reactivecircus/android-emulator-runner",
        "actions/upload-artifact",
      ]),
    );
    expect(smoke).not.toMatch(/apt-get|pip |pnpm|npm |curl |wget /);
  });

  it("walks the main flow with adb alone", () => {
    const script = read("scripts/ci/smoke-run.sh");
    for (const step of [
      "quick start",
      "Customer",
      "Quotation",
      "Invoice",
      "Payment",
      "PDF",
      "Backup",
      "Restore",
    ])
      expect(script).toContain(`step "${step}`);
    expect(script).not.toMatch(
      /maestro|appium|espresso|detox|uiautomator2|monkeyrunner|python/i,
    );
  });

  it("counts every field typed from a new install to the shared Invoice PDF, and fails above 4", () => {
    const script = read("scripts/ci/smoke-run.sh");
    const run = script.slice(script.indexOf("# --- The run ---"));
    const toShare = run.slice(0, run.indexOf("Share PDF opens the Share menu"));
    expect(toShare).toContain('step "PDF');
    // Typing goes through `enter`, which counts it; nothing is typed around it.
    expect(toShare).not.toMatch(/input text/);
    expect(toShare.match(/^\s*enter '/gm)?.length).toBeGreaterThan(0);
    const enter = script.slice(
      script.indexOf("\nenter() {"),
      script.indexOf("\n}\n", script.indexOf("\nenter() {")),
    );
    expect(enter).toMatch(/^\s*TYPED=\$\(\(TYPED \+ 1\)\)/m);
    expect(run).toMatch(/\[ "\$TYPED" -le 4 \]/);
  });

  it("counts from Home (owner, 2026-12-10), reporting the quick start apart", () => {
    const run = read("scripts/ci/smoke-run.sh");
    const home = run.indexOf("capture home");
    const restart = run.indexOf("SETUP_TYPED=$TYPED; TYPED=0");
    expect(restart).toBeGreaterThan(home);
    expect(restart).toBeLessThan(run.indexOf('step "Customer'));
    expect(run).toContain("quick start: $SETUP_TYPED");
    // The first line's Description starts as the Job's work: only the price is typed.
    const line = run.slice(
      run.indexOf("tap 'Type a line'"),
      run.indexOf("tap 'Add line'"),
    );
    expect(line).not.toContain("enter Description");
  });

  it("keeps the signature through Backup and Restore", () => {
    const script = read("scripts/ci/smoke-run.sh");
    const afterRestore = script.slice(script.indexOf('step "Restore'));
    expect(afterRestore).toContain("Your signature");
  });
});

describe("the launch check", () => {
  const script = read("scripts/ci/launch-check.sh");

  it("tags the quick start phone and finds the tag on the Invoice as printed", () => {
    const setup = script.slice(
      script.indexOf("walk_setup() {"),
      script.indexOf('echo "# Launch check"'),
    );
    expect(setup).toContain("tap 'Tag Phone'");
    expect(script).toMatch(
      /has "\$mode-invoice-preview" 'text="Mobile 0770000000"'/,
    );
  });

  it("opens a How this works topic and comes back to the typing left behind", () => {
    expect(script).toContain("tap 'How this works: Deposit and Credit'");
    expect(script).toMatch(/has "\$mode-how-back" 'text="25"'/);
  });
});

describe("the adb helpers", () => {
  it("live once, in adb-lib.sh, sourced by the launch check and the smoke run", () => {
    const lib = read("scripts/ci/adb-lib.sh");
    const shared = [...lib.matchAll(/^([a-z_]+)\(\) \{/gm)].map((m) => m[1]!);
    expect(shared).toEqual(
      expect.arrayContaining([
        "capture",
        "tap",
        "tap_field",
        "wait_for",
        "hide_keyboard",
        "open_link",
      ]),
    );
    for (const script of [
      "scripts/ci/launch-check.sh",
      "scripts/ci/smoke-run.sh",
    ]) {
      const text = read(script);
      expect(text).toContain('source "$(dirname "$0")/adb-lib.sh"');
      for (const name of shared)
        expect(text, `${script} defines ${name} again`).not.toMatch(
          new RegExp(`^${name}\\(\\) \\{`, "m"),
        );
    }
  });

  it("take a field label as a grep -E pattern, so ( ) and ? in a label are escaped", () => {
    for (const script of [
      "scripts/ci/launch-check.sh",
      "scripts/ci/smoke-run.sh",
    ])
      for (const [, label] of read(script).matchAll(
        /(?:tap_field|enter) '([^']*)'/g,
      ))
        expect(label, `${script}: tap_field '${label}'`).not.toMatch(
          /(^|[^\\])[()?]/,
        );
  });
});
