import { describe, expect, it } from "vitest";
import {
  applyFrom,
  discountFrom,
  discountText,
  lineFrom,
  lineTexts,
  lostTotalFrom,
  shareFrom,
  termsFrom,
  workFrom,
} from "./stepsForm";

// The Quotation and Invoice steps' rules for what the User types: each reader
// takes the typed text and returns the values to save or the problems to show.

const line = {
  priceListItemId: "p1",
  description: "Old",
  unit: "day",
  quantity: 1000,
  unitPrice: 500,
};

describe("A line", () => {
  it("reads the quantity and unit price, keeping the rest of the line", () => {
    expect(
      lineFrom(
        {
          description: "Labour",
          unit: "day",
          quantity: "2.5",
          unitPrice: "1,000.50",
        },
        line,
      ),
    ).toEqual({
      ok: true,
      value: {
        priceListItemId: "p1",
        description: "Labour",
        unit: "day",
        quantity: 2500,
        unitPrice: 100050,
      },
    });
  });

  it("takes a price of 0", () => {
    const r = lineFrom(
      { description: "Free call-out", unit: "", quantity: "1", unitPrice: "0" },
      line,
    );
    expect(r).toMatchObject({ ok: true, value: { unitPrice: 0 } });
  });

  it("asks for every field it cannot read, in the order they are shown", () => {
    const r = lineFrom(
      { description: "  ", unit: "", quantity: "0", unitPrice: "" },
      line,
    );
    expect(r).toEqual({
      ok: false,
      problems: {
        description: "Say what this line is for.",
        quantity: "Enter a quantity above zero, like 1 or 2.5.",
        unitPrice: "Enter an amount in US dollars, like 45 or 12.50.",
      },
    });
    expect(Object.keys(r.ok ? {} : r.problems)).toEqual([
      "description",
      "quantity",
      "unitPrice",
    ]);
  });

  it("asks only for the field that is wrong", () => {
    expect(
      lineFrom(
        { description: "Pipe", unit: "m", quantity: "", unitPrice: "12" },
        line,
      ),
    ).toEqual({
      ok: false,
      problems: { quantity: "Enter a quantity above zero, like 1 or 2.5." },
    });
  });
});

describe("A line's sheet as it opens", () => {
  it("shows the line as typed text", () => {
    expect(
      lineTexts({ ...line, quantity: 1500, unitPrice: 100050 }, false),
    ).toEqual({
      description: "Old",
      unit: "day",
      quantity: "1.5",
      unitPrice: "1000.50",
    });
  });

  it("leaves the price empty on a typed new line, even when its Description starts filled in", () => {
    const typed = {
      priceListItemId: null,
      description: "Kitchen rewiring",
      unit: "",
      quantity: 1000,
      unitPrice: 0,
    };
    expect(lineTexts(typed, true).unitPrice).toBe("");
    expect(lineTexts(typed, false).unitPrice).toBe("0.00");
    expect(lineTexts({ ...typed, priceListItemId: "p1" }, true).unitPrice).toBe(
      "0.00",
    );
  });
});

describe("The Discount", () => {
  it("is none when left empty", () => {
    expect(discountFrom("amount", "")).toEqual({ ok: true, value: null });
    expect(discountFrom("percent", "  ")).toEqual({ ok: true, value: null });
  });

  it("reads an amount in US$ or a percentage in tenths", () => {
    expect(discountFrom("amount", "1,000.50")).toEqual({
      ok: true,
      value: { kind: "amount", cents: 100050 },
    });
    expect(discountFrom("amount", "0")).toEqual({
      ok: true,
      value: { kind: "amount", cents: 0 },
    });
    expect(discountFrom("percent", "12.5")).toEqual({
      ok: true,
      value: { kind: "percent", tenths: 125 },
    });
    expect(discountFrom("percent", "0")).toEqual({
      ok: true,
      value: { kind: "percent", tenths: 0 },
    });
  });

  it("asks again for what it cannot read", () => {
    expect(discountFrom("amount", "ten")).toEqual({
      ok: false,
      problems: {
        discount: "Enter an amount in US dollars, like 45 or 12.50.",
      },
    });
    expect(discountFrom("percent", "100")).toEqual({
      ok: false,
      problems: { discount: "Enter a percentage from 0 to 99.9." },
    });
  });

  it("shows as typed text when the field opens", () => {
    expect(discountText(null)).toBe("");
    expect(discountText({ kind: "amount", cents: 100050 })).toBe("1000.50");
    expect(discountText({ kind: "percent", tenths: 125 })).toBe("12.5");
  });
});

describe("An Invoice's share of its Quotation's Discount", () => {
  it("is in US$, and nothing when left empty", () => {
    expect(shareFrom("")).toEqual({
      ok: true,
      value: { kind: "amount", cents: 0 },
    });
    expect(shareFrom("12.50")).toEqual({
      ok: true,
      value: { kind: "amount", cents: 1250 },
    });
  });

  it("asks again for what it cannot read", () => {
    expect(shareFrom("12.505")).toEqual({
      ok: false,
      problems: {
        discount: "Enter an amount in US dollars, like 45 or 12.50.",
      },
    });
  });
});

describe("A Quotation's terms", () => {
  it("reads the Deposit asked; empty is none", () => {
    expect(
      termsFrom({
        validUntil: "2026-12-31",
        deposit: "1,000.50",
        leadTime: "5 days",
      }),
    ).toEqual({
      ok: true,
      value: {
        validUntil: "2026-12-31",
        depositAsked: 100050,
        leadTime: "5 days",
      },
    });
    expect(termsFrom({ validUntil: null, deposit: " ", leadTime: "" })).toEqual(
      {
        ok: true,
        value: { validUntil: null, depositAsked: null, leadTime: "" },
      },
    );
  });

  it("passes a Deposit of 0 on, for the Quotation to refuse", () => {
    expect(
      termsFrom({ validUntil: null, deposit: "0", leadTime: "" }),
    ).toMatchObject({ ok: true, value: { depositAsked: 0 } });
  });

  it("asks again for a Deposit it cannot read", () => {
    expect(
      termsFrom({ validUntil: null, deposit: "half", leadTime: "" }),
    ).toEqual({
      ok: false,
      problems: {
        depositAsked: "Enter an amount in US dollars, like 45 or 12.50.",
      },
    });
  });
});

describe("The Deposit and Credit to apply at issue", () => {
  const untouched = { deposit: null, credit: null };
  const none = { deposit: 0, credit: 0, creditGivenBack: 0, total: 50000 };

  it("offers nothing when nothing is held", () => {
    expect(applyFrom(untouched, none)).toEqual({
      depositOffered: 0,
      creditMost: 0,
      creditOffered: 0,
      deposit: 0,
      credit: 0,
      problems: {},
    });
  });

  it("offers the Deposit held, up to the Total", () => {
    expect(applyFrom(untouched, { ...none, deposit: 20000 })).toMatchObject({
      depositOffered: 20000,
      deposit: 20000,
    });
    expect(applyFrom(untouched, { ...none, deposit: 80000 })).toMatchObject({
      depositOffered: 50000,
      deposit: 50000,
    });
    expect(
      applyFrom(untouched, { ...none, deposit: 80000, total: -100 }),
    ).toMatchObject({ depositOffered: 0, deposit: 0 });
  });

  it("applies what the User typed instead: blank is nothing", () => {
    const held = { ...none, deposit: 20000 };
    expect(applyFrom({ deposit: "150", credit: null }, held)).toMatchObject({
      depositOffered: 20000,
      deposit: 15000,
      problems: {},
    });
    expect(applyFrom({ deposit: "", credit: null }, held)).toMatchObject({
      deposit: 0,
      problems: {},
    });
    expect(applyFrom({ deposit: "0", credit: null }, held)).toMatchObject({
      deposit: 0,
      problems: {},
    });
    expect(
      applyFrom({ deposit: "1,000.50", credit: null }, held),
    ).toMatchObject({ deposit: 100050, problems: {} });
  });

  it("passes more than is held on, for the issue to refuse", () => {
    expect(
      applyFrom({ deposit: "300", credit: null }, { ...none, deposit: 20000 }),
    ).toMatchObject({ deposit: 30000, problems: {} });
    expect(
      applyFrom({ deposit: null, credit: "300" }, { ...none, credit: 20000 }),
    ).toMatchObject({ credit: 30000, problems: {} });
  });

  it("offers the Credit given back, up to what is held and what the Deposit leaves to pay", () => {
    const held = {
      deposit: 0,
      credit: 30000,
      creditGivenBack: 25000,
      total: 50000,
    };
    expect(applyFrom(untouched, held)).toMatchObject({
      creditMost: 30000,
      creditOffered: 25000,
      credit: 25000,
    });
    expect(applyFrom(untouched, { ...held, deposit: 40000 })).toMatchObject({
      deposit: 40000,
      creditMost: 10000,
      creditOffered: 10000,
      credit: 10000,
    });
    expect(
      applyFrom({ deposit: "", credit: null }, { ...held, deposit: 40000 }),
    ).toMatchObject({ creditMost: 30000, creditOffered: 25000 });
    expect(applyFrom({ deposit: null, credit: "" }, held)).toMatchObject({
      credit: 0,
      problems: {},
    });
  });

  it("while the Deposit cannot be read, offers Credit as if none were applied, and asks for the Deposit first", () => {
    const held = {
      deposit: 40000,
      credit: 30000,
      creditGivenBack: 25000,
      total: 50000,
    };
    expect(applyFrom({ deposit: "abc", credit: "x" }, held)).toEqual({
      depositOffered: 40000,
      creditMost: 30000,
      creditOffered: 25000,
      deposit: null,
      credit: null,
      problems: { deposit: "Enter an amount in US dollars, like 45 or 12.50." },
    });
    expect(applyFrom({ deposit: null, credit: "x" }, held)).toMatchObject({
      credit: null,
      problems: { credit: "Enter an amount in US dollars, like 45 or 12.50." },
    });
  });
});

describe("The real total when details are lost", () => {
  it("reads an amount above zero", () => {
    expect(lostTotalFrom("1,000.50")).toEqual({ ok: true, value: 100050 });
  });

  it("refuses blank, unreadable and zero", () => {
    expect(lostTotalFrom("")).toEqual({
      ok: false,
      problems: { total: "Enter an amount in US dollars, like 45 or 12.50." },
    });
    expect(lostTotalFrom("0")).toEqual({
      ok: false,
      problems: { total: "Enter the real total, more than US$0.00." },
    });
    expect(lostTotalFrom("0.00")).toEqual({
      ok: false,
      problems: { total: "Enter the real total, more than US$0.00." },
    });
  });
});

describe("What is the work?", () => {
  it("is at the chosen Site, or else the Customer's first", () => {
    const sites = [{ id: "s1" }, { id: "s2" }];
    expect(
      workFrom({ title: "Kitchen rewiring", siteId: "s2" }, sites),
    ).toEqual({ title: "Kitchen rewiring", siteId: "s2" });
    expect(workFrom({ title: "Kitchen rewiring", siteId: "" }, sites)).toEqual({
      title: "Kitchen rewiring",
      siteId: "s1",
    });
  });

  it("leaves the Site empty when the Customer has none, for the Job to refuse", () => {
    expect(workFrom({ title: "", siteId: "" }, [])).toEqual({
      title: "",
      siteId: "",
    });
  });
});
