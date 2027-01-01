import { describe, expect, it } from "vitest";
import { paysLine, refundStart } from "./shortcuts";
import type { RefundSource } from "./refunds";

// The one-choice shortcuts (spec: Fields per form): when only one thing is
// owed or held, the form names it instead of asking.

describe('"Pays INV-0012" on a Payment', () => {
  it("names the one Invoice owed", () => {
    expect(paysLine([{ kind: "invoice", title: "INV-0012" }])).toBe(
      "Pays INV-0012",
    );
  });

  it("names the one Deposit asked", () => {
    expect(paysLine([{ kind: "deposit", title: "Deposit on QUO-0004" }])).toBe(
      "Pays the Deposit on QUO-0004",
    );
  });

  it("says nothing when nothing, or more than one thing, is owed", () => {
    expect(paysLine([])).toBeNull();
    expect(
      paysLine([
        { kind: "invoice", title: "INV-0012" },
        { kind: "invoice", title: "INV-0013" },
      ]),
    ).toBeNull();
  });
});

const deposit: RefundSource = {
  kind: "deposit",
  quotationId: "q1",
  title: "Deposit on QUO-0004",
  held: 20_000,
  method: "cash",
};
const credit: RefundSource = {
  kind: "credit",
  title: "Credit",
  held: 5_000,
  method: null,
};

describe("The one-held Refund shortcut", () => {
  it("chooses the one Deposit or Credit held, with all of it as the Amount", () => {
    expect(refundStart([deposit])).toEqual({
      from: "q1",
      amount: 20_000,
      only: true,
    });
    expect(refundStart([credit])).toEqual({
      from: "credit",
      amount: 5_000,
      only: true,
    });
  });

  it("starts on the Quotation it was opened from, or the first, when more is held", () => {
    expect(refundStart([credit, deposit], "q1")).toEqual({
      from: "q1",
      amount: 20_000,
      only: false,
    });
    expect(refundStart([credit, deposit])).toEqual({
      from: "credit",
      amount: 5_000,
      only: false,
    });
  });

  it("chooses nothing when nothing is held", () => {
    expect(refundStart([])).toBeNull();
  });
});
