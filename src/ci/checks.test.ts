// The checks every change runs in CI besides the tests (ticket 16): ESLint and
// the package check. These keep the wiring from drifting.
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

describe("the CI checks", () => {
  const checks = job("checks");

  it("runs on every run, not only before a release", () => {
    expect(checks).not.toBe("");
    // The one condition: skipped when only notes change (ticket 19).
    const when = [...checks.matchAll(/^ {4}if: (.*)$/gm)].map((m) => m[1]);
    expect(when).toEqual([
      "${{ !cancelled() && needs.changes.outputs.notes-only != 'true' }}",
    ]);
  });

  it("runs ESLint with no warnings allowed", () => {
    expect(checks).toContain("run: pnpm lint");
    const scripts = JSON.parse(read("package.json")).scripts as Record<
      string,
      string
    >;
    expect(scripts.lint).toContain("--max-warnings 0");
  });

  it("checks the packages for known problems", () => {
    expect(checks).toContain("run: pnpm audit");
  });

  it("lets a known problem pass only with the reason written beside it", () => {
    const workspace = read("pnpm-workspace.yaml");
    const ignored = [...workspace.matchAll(/^\s+- (GHSA-[\w-]+)/gm)].map(
      (m) => m[1],
    );
    expect(ignored.length).toBeGreaterThan(0);
    for (const id of ignored) {
      const before = workspace.slice(0, workspace.indexOf(id!));
      expect(
        before
          .split("\n")
          .slice(-6)
          .some((l) => l.trim().startsWith("#")),
      ).toBe(true);
    }
  });
});
