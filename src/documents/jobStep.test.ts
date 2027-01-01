import { describe, expect, it } from "vitest";
import { jobStepChoice } from "./jobStep";

// The Job step of a new Quotation or Invoice (spec: Fields per form): it asks
// "What is the work?" when the Customer has no open Jobs, picks the one open Job by
// itself, and lists them otherwise.

const job = (id: string, status: "open" | "done" | "dropped") => ({
  id,
  status,
});

describe("The Job step's choice", () => {
  it("asks what the work is when the Customer has no open Jobs", () => {
    expect(jobStepChoice([])).toEqual({ kind: "new" });
    expect(jobStepChoice([job("a", "done"), job("b", "dropped")])).toEqual({
      kind: "new",
    });
  });

  it("picks the one open Job by itself", () => {
    expect(jobStepChoice([job("a", "open")])).toEqual({
      kind: "one",
      jobId: "a",
    });
    expect(
      jobStepChoice([job("a", "done"), job("b", "open"), job("c", "dropped")]),
    ).toEqual({ kind: "one", jobId: "b" });
  });

  it("lists the Jobs when two or more are open", () => {
    expect(jobStepChoice([job("a", "open"), job("b", "open")])).toEqual({
      kind: "list",
    });
    expect(
      jobStepChoice([job("a", "open"), job("b", "done"), job("c", "open")]),
    ).toEqual({ kind: "list" });
  });
});
