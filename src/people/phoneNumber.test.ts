import { describe, expect, it } from "vitest";
import {
  lengthProblem,
  numberHas,
  sameNumber,
  worldDigits,
} from "./phoneNumber";

describe("phone numbers in international form", () => {
  it("reads the ways a Zimbabwe number is written as the same digits", () => {
    for (const typed of [
      "0772 123 456",
      "+263772123456",
      "772123456",
      "+263 (77) 212-3456",
      "00263 772 123 456",
      "263772123456",
    ])
      expect(worldDigits(typed, "Zimbabwe")).toBe("263772123456");
  });

  it("uses the Customer's country for a number written without its code", () => {
    expect(worldDigits("082 123 4567", "South Africa")).toBe("27821234567");
    expect(worldDigits("71 234 567", "Botswana")).toBe("26771234567");
    expect(worldDigits("082 123 4567", "")).toBe("263821234567");
  });

  it("keeps a number with its own code whatever the country", () => {
    expect(worldDigits("+27 82 123 4567", "Zimbabwe")).toBe("27821234567");
  });

  it("matches two numbers written differently", () => {
    expect(sameNumber("0772 123 456", "+263772123456", "Zimbabwe")).toBe(true);
    expect(sameNumber("0772 123 456", "0772 123 457", "Zimbabwe")).toBe(false);
  });

  it("finds a number from all of it or a part, written any of these ways", () => {
    for (const search of [
      "0772 123 456",
      "+263772123456",
      "772123456",
      "123 456",
      "263 772",
    ])
      expect(numberHas("0772123456", search, "Zimbabwe")).toBe(true);
    expect(numberHas("+263 77 212 3456", "0772123456", "")).toBe(true);
    expect(numberHas("0772 123 456", "0712", "Zimbabwe")).toBe(false);
  });
});

describe("a plausible length for the country", () => {
  it("passes a Zimbabwe mobile or landline", () => {
    expect(lengthProblem("077 123 4567", "Zimbabwe")).toBeNull();
    expect(lengthProblem("024 270 1234", "Zimbabwe")).toBeNull();
    expect(lengthProblem("+263 77 123 4567", "")).toBeNull();
  });

  it("refuses too few or too many digits, saying which", () => {
    expect(lengthProblem("07712", "Zimbabwe")).toBe(
      "This number is too short for Zimbabwe. Check it, for example 077 123 4567.",
    );
    expect(lengthProblem("077 123 4567 89", "Zimbabwe")).toBe(
      "This number is too long for Zimbabwe. Check it, for example 077 123 4567.",
    );
    expect(lengthProblem("082 123 45", "South Africa")).toBe(
      "This number is too short for South Africa. Check it, for example 077 123 4567.",
    );
  });

  it("judges a number with its own code by that code's country", () => {
    expect(lengthProblem("+27 82 123 4567", "Zimbabwe")).toBeNull();
    expect(lengthProblem("+27 82 123", "Zimbabwe")).toBe(
      "This number is too short for South Africa. Check it, for example 077 123 4567.",
    );
  });

  it("allows any length a phone number can have when the country is not known", () => {
    expect(lengthProblem("+999 1234 5678", "Zimbabwe")).toBeNull();
    expect(lengthProblem("0123 456 789", "Atlantis")).toBeNull();
    expect(lengthProblem("+999 12", "Zimbabwe")).toBe(
      "This number is too short. Check it, for example 077 123 4567.",
    );
  });
});
