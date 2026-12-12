import { describe, expect, it } from "vitest";
import { InputError, refusal } from "./input";

describe("a save the User must fix", () => {
  it("keeps a problem per field and says them all in one message", () => {
    const e = new InputError({ name: "Enter the name.", phone: "Enter the phone number." });
    expect(e.problems).toEqual({ name: "Enter the name.", phone: "Enter the phone number." });
    expect(e.message).toBe("Enter the name. Enter the phone number.");
  });

  it("has no refusal when the save goes through", () => {
    let saved = false;
    expect(refusal(() => (saved = true))).toBeNull();
    expect(saved).toBe(true);
  });

  it("gives back the refusal when the User must fix something", () => {
    const found = refusal(() => {
      throw new InputError({ reason: "Say why it is cancelled." });
    });
    expect(found?.problems).toEqual({ reason: "Say why it is cancelled." });
  });

  it("lets any other failure through", () => {
    expect(() =>
      refusal(() => {
        throw new Error("disk full");
      }),
    ).toThrow("disk full");
  });
});
