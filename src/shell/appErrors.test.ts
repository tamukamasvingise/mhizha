import { describe, expect, it } from "vitest";
import { appErrorHandler, NOT_FATAL_NOTICE } from "./appErrors";

function seen() {
  const log: string[] = [];
  const handle = appErrorHandler({
    logError: (place, error) =>
      log.push(`log ${place}: ${(error as Error).message}`),
    showProblem: () => log.push("problem screen"),
    showNotice: (text) => log.push(`notice: ${text}`),
  });
  return { log, handle };
}

describe("errors outside drawing a screen", () => {
  it("an error that is not fatal is logged and shown, and the app carries on", () => {
    const { log, handle } = seen();
    handle(new Error("share failed"), false);
    expect(log).toEqual([
      "log app: share failed",
      `notice: ${NOT_FATAL_NOTICE}`,
    ]);
  });

  it("a fatal error is logged and still goes to the problem screen and its Restart", () => {
    const { log, handle } = seen();
    handle(new Error("broken"), true);
    expect(log).toEqual(["log app: broken", "problem screen"]);
  });

  it("an error that does not say whether it is fatal is treated as fatal", () => {
    const { log, handle } = seen();
    handle(new Error("unknown"));
    expect(log).toEqual(["log app: unknown", "problem screen"]);
  });

  it("the notice tells the User their records are safe and what to do", () => {
    expect(NOT_FATAL_NOTICE).toBe(
      "Something went wrong. Your records are safe. Try again, or send a problem report.",
    );
  });
});
