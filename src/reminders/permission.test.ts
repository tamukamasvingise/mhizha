import { describe, expect, it } from "vitest";
import { shouldExplain } from "./permission";

// Asking to notify: Mhizha explains why first, and only when Android would
// still show its own question.

describe("shouldExplain", () => {
  it("explains when Android has not been asked yet (Android 13 and later)", () => {
    expect(
      shouldExplain({ status: "undetermined", canAskAgain: true }, false),
    ).toBe(true);
  });

  it("does not ask when notifications are already allowed (Android 10 to 12 allow them unasked)", () => {
    expect(shouldExplain({ status: "granted", canAskAgain: true }, false)).toBe(
      false,
    );
  });

  it("explains again after one No, which Android allows, but not in the same session", () => {
    expect(shouldExplain({ status: "denied", canAskAgain: true }, false)).toBe(
      true,
    );
    expect(shouldExplain({ status: "denied", canAskAgain: true }, true)).toBe(
      false,
    );
  });

  it("never asks once Android will not show its question again", () => {
    expect(shouldExplain({ status: "denied", canAskAgain: false }, false)).toBe(
      false,
    );
  });
});
