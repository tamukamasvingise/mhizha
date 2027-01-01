import { describe, expect, it } from "vitest";
import { appHelp, help, howItWorks, tutorials } from "./help";

describe("Help", () => {
  it("carries the six tutorials, Get started first, in the order the work happens", () => {
    expect(tutorials.map((t) => t.title)).toEqual([
      "Get started",
      "Make a Quotation",
      "Turn a Quotation into an Invoice",
      "Record a payment",
      "Make a Backup",
      "Restore from a Backup",
    ]);
    for (const t of tutorials) expect(t.steps.length).toBeGreaterThan(1);
  });

  it("warns that GitHub issues are public before the User asks for help there", () => {
    const support = help.find((s) => s.id === "support")!;
    expect(support.steps.join(" ")).toMatch(/issues are public/i);
  });

  it("says what to do if Mhizha ever has to be built under a new key", () => {
    expect(
      help.some((s) => /new key/i.test([s.title, ...s.steps].join(" "))),
    ).toBe(true);
  });

  it("starts with the whole path from first open to a shared Invoice", () => {
    const steps = tutorials[0]!.steps.join(" ");
    expect(steps).toMatch(/name and phone number/);
    expect(steps).toMatch(/Restore/);
    expect(steps).toMatch(/Finish setting up/);
    expect(steps).toMatch(/draw your signature/);
  });

  it("matches the screens: More details, the Job step and the Settings groups", () => {
    const steps = (id: string) =>
      tutorials.find((t) => t.id === id)!.steps.join(" ");
    expect(steps("quotation")).toMatch(/one open Job, it is picked for you/);
    expect(steps("quotation")).toMatch(
      /Valid until, Deposit asked and Discount are under More details/,
    );
    expect(steps("invoice")).toMatch(
      /Due date, Order No. and Discount are under More details/,
    );
    expect(steps("payment")).toMatch(
      /only one Invoice is owed, it is picked for you/,
    );
    expect(steps("backup")).toMatch(
      /^Open Settings, This phone, and tap Back up\./,
    );
    expect(steps("restore")).toMatch(
      /Entering Documents again after a restore/,
    );
  });

  it("explains six things in the app only, each opened by How this works", () => {
    expect(howItWorks.map((t) => t.title)).toEqual([
      "Deposit and Credit",
      "Discount share",
      "Entering Documents again after a restore",
      "Opening balances",
      "Start date",
      "Sales before the Start date",
    ]);
    for (const t of howItWorks) {
      expect(appHelp).toContain(t);
      expect(help).not.toContain(t);
    }
  });

  it("keeps Getting help last in the app", () => {
    expect(appHelp.at(-1)!.id).toBe("support");
    expect(appHelp.slice(0, tutorials.length)).toEqual(tutorials);
  });
});
