import { describe, expect, it } from "vitest";
import { validFor } from "./checkMore";

// What Check and issue's More details row says about a Quotation's Valid until.

describe("Valid until in the summary", () => {
  it("counts the days from the issue date", () => {
    expect(validFor("2026-11-27", "2026-12-11")).toBe("Valid 14 days");
    expect(validFor("2026-11-27", "2026-11-28")).toBe("Valid 1 day");
    expect(validFor("2026-11-27", "2026-11-27")).toBe(
      "Valid until the issue date",
    );
  });
});
