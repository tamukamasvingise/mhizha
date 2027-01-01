import { describe, expect, it } from "vitest";
import {
  creditFrom,
  partAmountFrom,
  paymentFrom,
  refundAmountFrom,
} from "./form";

// The Payment, Credit and Refund forms' rules for what the User types: each
// reader takes the typed text and returns the values to save or the problems to show.

const inv1 = {
  id: "i1",
  kind: "invoice" as const,
  title: "INV-0001",
  owed: 10_000,
  suggested: 10_000,
};
const inv2 = {
  id: "i2",
  kind: "invoice" as const,
  title: "INV-0002",
  owed: 5_000,
  suggested: 5_000,
};
const dep = {
  id: "q1",
  kind: "deposit" as const,
  title: "Deposit on QUO-0001",
  owed: 20_000,
  suggested: 8_000,
};

describe("The amount received", () => {
  it("reads US dollars and spreads them over what is ticked, oldest first, the rest kept as Credit", () => {
    expect(paymentFrom("120", [inv1, inv2], new Set(["i1", "i2"]), {})).toEqual(
      {
        amount: 12_000,
        parts: [
          { invoiceId: "i1", amount: 10_000 },
          { invoiceId: "i2", amount: 2_000 },
        ],
        toCredit: 0,
        on: { i1: 10_000, i2: 2_000 },
        problems: {},
      },
    );
  });

  it("puts its suggested amount on a Deposit, keeps an amount the User changed, and keeps the rest as Credit", () => {
    const r = paymentFrom("200", [inv1, dep], new Set(["i1", "q1"]), {
      i1: 4_000,
    });
    expect(r.parts).toEqual([
      { invoiceId: "i1", amount: 4_000 },
      { quotationId: "q1", amount: 8_000 },
    ]);
    expect(r.toCredit).toBe(8_000);
  });

  it("puts nothing on what is not ticked", () => {
    expect(paymentFrom("30", [inv1, inv2], new Set(["i2"]), {})).toMatchObject({
      parts: [{ invoiceId: "i2", amount: 3_000 }],
      toCredit: 0,
      on: { i2: 3_000 },
    });
  });

  it("is nothing while blank, and the save asks for it", () => {
    expect(paymentFrom("  ", [inv1], new Set(["i1"]), {})).toMatchObject({
      amount: 0,
      parts: [],
      toCredit: 0,
      problems: {},
    });
  });

  it("asks again for an amount it cannot read, putting nothing anywhere", () => {
    expect(paymentFrom("12.5.0", [inv1], new Set(["i1"]), {})).toMatchObject({
      amount: 0,
      parts: [],
      problems: { amount: "Enter an amount in US dollars, like 45 or 12.50." },
    });
  });
});

describe("Changing the amount on one Invoice or Deposit", () => {
  it("reads the amount, up to what it takes", () => {
    expect(partAmountFrom("100", inv1)).toEqual({ ok: true, value: 10_000 });
    expect(partAmountFrom("0", inv1)).toEqual({ ok: true, value: 0 });
  });

  it("refuses more than an Invoice owes", () => {
    expect(partAmountFrom("100.01", inv1)).toEqual({
      ok: false,
      problems: { amount: "INV-0001 owes US$100.00. Put no more on it." },
    });
  });

  it("refuses more than a Deposit can be", () => {
    expect(partAmountFrom("201", dep)).toEqual({
      ok: false,
      problems: { amount: "Deposit on QUO-0001 can be at most US$200.00." },
    });
  });

  it("asks again for an amount it cannot read, blank included", () => {
    expect(partAmountFrom("", inv1)).toEqual({
      ok: false,
      problems: { amount: "Enter an amount in US dollars, like 45 or 12.50." },
    });
  });
});

describe("Credit to apply", () => {
  it("reads the amount; what is held is checked when it is applied", () => {
    expect(creditFrom("50")).toEqual({ ok: true, value: 5_000 });
  });

  it("asks again for an amount it cannot read, blank included", () => {
    const problems = {
      amount: "Enter an amount in US dollars, like 45 or 12.50.",
    };
    expect(creditFrom("")).toEqual({ ok: false, problems });
    expect(creditFrom("fifty")).toEqual({ ok: false, problems });
  });
});

describe("The amount paid back on a Refund", () => {
  it("reads US dollars; what is held is checked when it is issued", () => {
    expect(refundAmountFrom("1,000.50")).toEqual({
      amount: 100_050,
      problems: {},
    });
  });

  it("is nothing while blank, and issuing asks for it", () => {
    expect(refundAmountFrom("")).toEqual({ amount: 0, problems: {} });
  });

  it("asks again for an amount it cannot read", () => {
    expect(refundAmountFrom("-5")).toEqual({
      amount: 0,
      problems: { amount: "Enter an amount in US dollars, like 45 or 12.50." },
    });
  });
});
