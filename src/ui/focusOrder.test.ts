import { describe, expect, it } from "vitest";
import { firstProblem, keepInView, nextField } from "./focusOrder";

// A form's fields in the order they sit on screen, keyed as its problems are.
const customer = ["name", "phones.0", "phones.1"];

describe("Next on the keyboard", () => {
  it("goes to the field below", () => {
    expect(nextField(customer, "name")).toBe("phones.0");
    expect(nextField(customer, "phones.0")).toBe("phones.1");
  });

  it("has nowhere to go from the last field, so that field saves", () => {
    expect(nextField(customer, "phones.1")).toBeNull();
  });

  it("skips a field that is not on screen", () => {
    const shown = new Set(["name", "phones.1"]);
    expect(nextField(customer, "name", (k) => shown.has(k))).toBe("phones.1");
    expect(
      nextField(["name", "phones.0"], "name", (k) => k === "name"),
    ).toBeNull();
  });
});

describe("Save with problems", () => {
  it("lands on the highest field with a problem, whatever order the problems came in", () => {
    expect(
      firstProblem(customer, {
        "phones.1": "Check this number.",
        name: "Enter the Customer's name.",
      }),
    ).toBe("name");
    expect(firstProblem(customer, { "phones.1": "Check this number." })).toBe(
      "phones.1",
    );
  });

  it("lands nowhere when no field on the form has a problem", () => {
    expect(firstProblem(customer, {})).toBeNull();
    expect(
      firstProblem(customer, { email: "Check the email address." }),
    ).toBeNull();
  });
});

describe("keeping the focused field in view", () => {
  // The visible part of the form: 400 dp tall, scrolled 100 dp down; 16 dp kept clear around the field.
  const view = { offset: 100, height: 400, margin: 16 };

  it("leaves the form still when the field is in view", () => {
    expect(keepInView({ ...view, top: 200, bottom: 248 })).toBeNull();
  });

  it("scrolls up to a field covered by the keyboard, with the margin below it", () => {
    expect(keepInView({ ...view, top: 500, bottom: 548 })).toBe(548 + 16 - 400);
  });

  it("scrolls down to a field above the view, with the margin above it", () => {
    expect(keepInView({ ...view, top: 40, bottom: 88 })).toBe(24);
    expect(keepInView({ ...view, top: 8, bottom: 56 })).toBe(0);
  });

  it("shows the top of a field taller than the view", () => {
    expect(keepInView({ ...view, top: 300, bottom: 900 })).toBe(284);
  });
});
