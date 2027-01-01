// CI's test-first job, run on kind:behaviour PRs.
// A behaviour change brings its tests first, in their own commit whose subject
// starts with `test:`, and those tests fail there, before the code exists.
// This job is red when there is no `test:` commit, when that commit holds code
// as well as tests, when it adds or changes no test file (deleting tests is not
// enough), or when its new tests pass at that commit.
//
// Usage: node .github/scripts/test-first.mjs <base sha> <head sha>
// It checks out the `test:` commit, installs, and runs `pnpm test <files>`.
import { execFileSync, spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";

// Unit test files. Playwright's e2e specs are not run here.
export const TEST_FILE = /\.test\.[cm]?[jt]sx?$/;

const git = (args, cwd) => execFileSync("git", args, { cwd, encoding: "utf8" }).trim();

// Returns { sha, tests } for the PR's first `test:` commit, or { error }.
export function findTestCommit(base, head, cwd) {
  const commits = git(["rev-list", "--reverse", "--no-merges", `${base}..${head}`], cwd)
    .split("\n")
    .filter(Boolean);
  const sha = commits.find((c) => git(["log", "-1", "--format=%s", c], cwd).startsWith("test:"));
  if (!sha) {
    return { error: "No commit starts with test:. Put the new tests in a test: commit before the code." };
  }
  // Lines of "<status>\t<path>". Only added or changed test files are run: a deleted
  // test proves nothing, and a deleted file passed to `pnpm test` would fail for that
  // reason alone.
  const changes = git(["diff-tree", "--no-commit-id", "--name-status", "--no-renames", "-r", "--root", sha], cwd)
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [status, path] = line.split("\t");
      return { status, path };
    });
  const tests = changes.filter((c) => TEST_FILE.test(c.path) && /^[AM]$/.test(c.status)).map((c) => c.path);
  const other = changes.filter((c) => !TEST_FILE.test(c.path)).map((c) => c.path);
  if (tests.length === 0) {
    return { error: `The test: commit ${sha.slice(0, 7)} changes no test file (*.test.*).` };
  }
  if (other.length > 0) {
    return {
      error: `The test: commit ${sha.slice(0, 7)} also changes ${other.join(", ")}. Tests and code go in separate commits.`,
    };
  }
  return { sha, tests };
}

function pnpm(args, cwd) {
  return spawnSync("pnpm", args, { cwd, stdio: "inherit", shell: process.platform === "win32" }).status;
}

export function main([base, head], cwd = process.cwd()) {
  if (!base || !head) {
    console.error("Usage: node .github/scripts/test-first.mjs <base sha> <head sha>");
    return 1;
  }
  const found = findTestCommit(base, head, cwd);
  if (found.error) {
    console.error(`test-first: ${found.error}`);
    return 1;
  }
  console.log(`test-first: running ${found.tests.join(", ")} at ${found.sha.slice(0, 7)}; they must fail.`);
  git(["checkout", "--quiet", "--detach", found.sha], cwd);
  if (pnpm(["install", "--frozen-lockfile"], cwd) !== 0) {
    console.error("test-first: pnpm install failed at the test: commit.");
    return 1;
  }
  if (pnpm(["test", ...found.tests], cwd) === 0) {
    console.error("test-first: the new tests pass before the code exists, so they don't test the change.");
    return 1;
  }
  console.log("test-first: the new tests fail at the test: commit, as they should.");
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exit(main(process.argv.slice(2)));
}
