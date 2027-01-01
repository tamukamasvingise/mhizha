import { describe, expect, it } from "vitest";
import {
  amountText,
  done,
  InputError,
  problemsAfter,
  refusal,
  refused,
  typedAmount,
  wholeNumber,
} from "./input";

describe("a save the User must fix", () => {
  it("keeps a problem per field and says them all in one message", () => {
    const e = new InputError({
      name: "Enter the name.",
      phone: "Enter the phone number.",
    });
    expect(e.problems).toEqual({
      name: "Enter the name.",
      phone: "Enter the phone number.",
    });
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

describe("the problems shown after a save", () => {
  const shown = {
    depositAsked: "Enter an amount in US dollars, like 45 or 12.50.",
    validUntil: "Pick the last day the prices hold.",
  };
  const refused = new InputError({
    validUntil: "Valid until is before today. Pick today or a later day.",
  });

  it("are the refusal's alone, or none once saved", () => {
    expect(problemsAfter(shown, refused)).toEqual(refused.problems);
    expect(problemsAfter(shown, null)).toEqual({});
  });

  it("for a save of some fields, keep every other problem shown when refused", () => {
    expect(
      problemsAfter(shown, refused, ["depositAsked", "validUntil"]),
    ).toEqual({
      depositAsked: "Enter an amount in US dollars, like 45 or 12.50.",
      validUntil: "Valid until is before today. Pick today or a later day.",
    });
  });

  it("for a save of some fields, clear just those once saved", () => {
    expect(
      problemsAfter({ ...shown, other: "Fix this." }, null, [
        "depositAsked",
        "validUntil",
      ]),
    ).toEqual({ other: "Fix this." });
  });
});

describe("what was typed", () => {
  it("reads an amount in US$, blank as nothing", () => {
    expect(typedAmount("")).toEqual({ ok: true, cents: 0 });
    expect(typedAmount("  ")).toEqual({ ok: true, cents: 0 });
    expect(typedAmount("12.50")).toEqual({ ok: true, cents: 1250 });
    expect(typedAmount("abc")).toEqual({
      ok: false,
      message: "Enter an amount in US dollars, like 45 or 12.50.",
    });
  });

  it("shows an amount as it is typed", () => {
    expect(amountText(20_000)).toBe("200.00");
    expect(amountText(5)).toBe("0.05");
  });

  it("reads a whole number in digits, or none", () => {
    expect(wholeNumber(" 12 ")).toBe(12);
    expect(wholeNumber("0")).toBe(0);
    expect(wholeNumber("")).toBeUndefined();
    expect(wholeNumber("4.6")).toBeUndefined();
    expect(wholeNumber("1,000")).toBeUndefined();
    expect(wholeNumber("REC-12")).toBeUndefined();
  });

  it("is read into the values to save, or the problems to show", () => {
    expect(done(3)).toEqual({ ok: true, value: 3 });
    expect(refused({ amount: "Enter the amount." })).toEqual({
      ok: false,
      problems: { amount: "Enter the amount." },
    });
  });
});
