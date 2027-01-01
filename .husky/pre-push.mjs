// Git pre-push hook: runs `pnpm verify` before anything is pushed.
// The one exception: when every pushed head commit's subject starts with
// `wip:`, the push goes through untested so a paused ticket can be saved.
// CI still runs on the PR, and a red PR can't merge.
//
// Git passes one line per pushed ref on stdin:
//   <local ref> <local sha> <remote ref> <remote sha>
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const ZERO = /^0+$/;

const heads = readFileSync(0, "utf8")
  .split(/\r?\n/)
  .map((line) => line.trim().split(/\s+/)[1])
  .filter((sha) => sha && !ZERO.test(sha)); // a deleted ref has nothing to test

// Only deleted refs: nothing to test.
if (heads.length === 0) process.exit(0);

const subject = (sha) =>
  execFileSync("git", ["log", "-1", "--format=%s", sha], { encoding: "utf8" }).trim();

if (heads.every((sha) => subject(sha).startsWith("wip:"))) {
  console.error("pre-push: head commit starts with wip:, skipping pnpm verify. CI still runs.");
  process.exit(0);
}

// pnpm is pnpm.cmd on Windows, so it needs a shell there. The command goes as one
// string: passing args with shell: true is deprecated (DEP0190).
const run =
  process.platform === "win32"
    ? spawnSync("pnpm verify", { stdio: "inherit", shell: true })
    : spawnSync("pnpm", ["verify"], { stdio: "inherit" });
if (run.status !== 0) {
  console.error("pre-push: pnpm verify failed, so nothing was pushed. Fix it, or commit with wip: to pause.");
  process.exit(1);
}
