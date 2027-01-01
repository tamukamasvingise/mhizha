// SessionStart hook for Project repos. In a cloud session (CLAUDE_CODE_REMOTE
// is "true") it runs `pnpm install`, which installs the packages and, through
// the `prepare` script, the git hooks. On the laptop it does nothing: the
// owner runs `pnpm install` there.
import { spawnSync } from "node:child_process";

if (process.env.CLAUDE_CODE_REMOTE !== "true") process.exit(0);

// stdout of a SessionStart hook goes into Claude's context, so pnpm's output
// goes to stderr instead. pnpm is pnpm.cmd on Windows, so it needs a shell there.
// The command goes as one string: passing args with shell: true is deprecated
// (DEP0190). The same way as the pre-push hook.
const stdio = ["ignore", process.stderr, process.stderr];
const run =
  process.platform === "win32"
    ? spawnSync("pnpm install", { stdio, shell: true })
    : spawnSync("pnpm", ["install"], { stdio });
if (run.status !== 0) {
  console.error("session-start: pnpm install failed, so the git hooks may be missing.");
  process.exit(1);
}
console.log("pnpm install ran: packages and git hooks are in place.");
