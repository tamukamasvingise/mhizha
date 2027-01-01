// Ticket 19: every pull request reports its required checks (test, checks,
// apk), so main can be protected with no admin bypass. A change to planning
// notes or Markdown alone skips them, and GitHub counts a skipped job as passed.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(__dirname, "..", "..");
const ci = readFileSync(join(root, ".github/workflows/ci.yml"), "utf8");

/** The lines of one top-level job in ci.yml, up to the next job. */
function job(name: string): string {
  const lines = ci.split("\n");
  const start = lines.indexOf(`  ${name}:`);
  if (start < 0) return "";
  const end = lines.findIndex(
    (l, i) => i > start && /^ {2}[a-z][\w-]*:\s*$/.test(l),
  );
  return lines.slice(start, end < 0 ? undefined : end).join("\n");
}

/** The pattern the changes job uses for a file that is only notes. */
function notesPattern(): RegExp {
  const grep = job("changes").match(/grep -vqE '([^']+)'/)?.[1];
  expect(grep).toBeDefined();
  return new RegExp(grep!);
}

const notesOnly = (files: string[]) =>
  files.length > 0 && files.every((f) => notesPattern().test(f));

describe("CI on a change to notes alone", () => {
  it("starts on every pull request and push to main, whatever changed", () => {
    expect(ci).not.toContain("paths-ignore");
    expect(ci).not.toMatch(/^\s+paths:/m);
  });

  it("skips the required jobs only when the changes job says notes only", () => {
    for (const name of ["test", "checks", "apk"]) {
      const body = job(name);
      expect(body).toContain("needs: changes");
      // !cancelled(): a changes job that fails leaves no answer, so everything runs.
      expect(body).toMatch(
        /^ {4}if: \$\{\{ !cancelled\(\) && needs\.changes\.outputs\.notes-only != 'true' \}\}$/m,
      );
    }
  });

  it("answers only for pull requests and main, so a release or a manual run tests everything", () => {
    const diff = job("changes");
    expect(diff).toContain(
      "if: github.event_name == 'pull_request' || github.ref == 'refs/heads/main'",
    );
  });

  it("counts planning notes and Markdown as notes, and nothing else", () => {
    expect(notesOnly([".scratch/mhizha-mvp/issues/19-ci-on-every-pr.md"])).toBe(
      true,
    );
    expect(
      notesOnly(["README.md", "docs/releasing.md", ".scratch/map.txt"]),
    ).toBe(true);
    expect(notesOnly(["README.md", "src/app.tsx"])).toBe(false);
    expect(notesOnly([".github/workflows/ci.yml"])).toBe(false);
    expect(notesOnly(["docs/md.ts", "scratch/a.md.ts"])).toBe(false);
    expect(notesOnly([])).toBe(false);
  });
});

describe("the package check", () => {
  /** The pattern the changes job uses for a file that sets the packages. */
  const packages = () =>
    new RegExp(job("changes").match(/grep -qE '([^']+)'/)![1]!);

  it("is skipped only on a pull request that changes no package file", () => {
    expect(job("changes")).toContain(
      '[ "$GITHUB_EVENT_NAME" = pull_request ] && ! echo "$files" | grep -qE',
    );
    expect(job("checks")).toMatch(
      /- run: pnpm audit\n\s+if: needs\.changes\.outputs\.packages-same != 'true'/,
    );
    for (const f of ["package.json", "pnpm-lock.yaml", "pnpm-workspace.yaml"])
      expect(packages().test(f)).toBe(true);
    for (const f of [
      "src/app.tsx",
      "docs/package.json.md",
      ".github/workflows/ci.yml",
    ])
      expect(packages().test(f)).toBe(false);
  });

  it("runs every day", () => {
    const daily = readFileSync(
      join(root, ".github/workflows/package-check.yml"),
      "utf8",
    );
    expect(daily).toMatch(/cron: '\d+ \d+ \* \* \*'/);
    expect(daily).toContain("- run: pnpm audit");
  });
});
