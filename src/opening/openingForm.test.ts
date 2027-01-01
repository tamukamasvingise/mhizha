import { describe, expect, it } from "vitest";
import { noAddress, untagged, type CustomerDetails } from "../people";
import { startNew } from "../setup/store";
import { freshDb } from "../testing";
import {
  openingFrom,
  salesBlank,
  salesTexts,
  saveSalesTexts,
} from "./openingForm";

// The Opening balance sheet's rules for what the User types: the amount, the
// earlier invoice's number and date, and a new Customer typed on the sheet.

const texts = {
  kind: "owed" as const,
  amount: "1,200.50",
  oldNumber: "1234",
  oldDate: "2026-03-03",
  note: "",
  jobId: "",
};
const newCustomer = (name: string, phone: string): CustomerDetails => ({
  kind: "person",
  name,
  phones: [untagged(phone)],
  whatsapp: "",
  email: "",
  address: noAddress,
  taxNumber: "",
});

describe("An Opening balance item typed", () => {
  it("reads the amount and keeps the earlier invoice, with no Job", () => {
    expect(openingFrom(texts, null)).toEqual({
      ok: true,
      value: {
        kind: "owed",
        amount: 120050,
        oldNumber: "1234",
        oldDate: "2026-03-03",
        note: "",
        jobId: null,
      },
    });
  });

  it("has no date or Job when they are left empty, and keeps a chosen Job", () => {
    expect(openingFrom({ ...texts, oldDate: "" }, null)).toMatchObject({
      ok: true,
      value: { oldDate: null, jobId: null },
    });
    expect(openingFrom({ ...texts, jobId: "j1" }, null)).toMatchObject({
      ok: true,
      value: { jobId: "j1" },
    });
  });

  it("asks for the amount when none is typed", () => {
    expect(openingFrom({ ...texts, amount: " " }, null)).toEqual({
      ok: false,
      problems: { amount: "Enter the amount, more than US$0.00." },
    });
  });

  it("says how to type an amount it cannot read", () => {
    expect(openingFrom({ ...texts, amount: "lots" }, null)).toEqual({
      ok: false,
      problems: { amount: "Enter an amount in US dollars, like 45 or 12.50." },
    });
  });

  it("asks for a new Customer's name after the amount; a phone is optional", () => {
    const r = openingFrom({ ...texts, amount: "" }, newCustomer("", ""));
    expect(r.ok).toBe(false);
    expect(Object.keys(r.ok ? {} : r.problems)).toEqual(["amount", "name"]);
    expect(r).toMatchObject({
      problems: { name: "Enter the Customer's name." },
    });
  });

  it("takes a new Customer with a name and phone", () => {
    expect(
      openingFrom(texts, newCustomer("Tendai Moyo", "077 123 4567")),
    ).toMatchObject({ ok: true, value: { amount: 120050 } });
  });
});

describe("The sales in the 12 months before the Start date", () => {
  const started = () => {
    const db = freshDb(() => Date.parse("2026-11-27T12:00:00Z"));
    startNew(db, "2026-09-01");
    return db;
  };

  it("start empty, one field for each month", () => {
    const db = started();
    const texts = salesTexts(db);
    expect(Object.keys(texts)).toHaveLength(12);
    expect(texts["2025-09"]).toBe("");
    expect(texts["2026-08"]).toBe("");
    expect(salesBlank(db)).toBe(true);
  });

  it("are saved as typed, and show again in dollars; a blank month stays blank", () => {
    const db = started();
    expect(
      saveSalesTexts(db, {
        ...salesTexts(db),
        "2026-07": "2,200",
        "2026-08": "0",
        "2026-06": " ",
      }),
    ).toEqual({});
    expect(salesTexts(db)).toMatchObject({
      "2026-07": "2200.00",
      "2026-08": "0.00",
      "2026-06": "",
    });
    expect(salesBlank(db)).toBe(false);
  });

  it("are not saved while a month cannot be read, and say which month", () => {
    const db = started();
    expect(
      saveSalesTexts(db, {
        ...salesTexts(db),
        "2026-07": "2,200",
        "2026-08": "lots",
      }),
    ).toEqual({
      "2026-08": "Enter an amount in US dollars, like 45 or 12.50.",
    });
    expect(salesBlank(db)).toBe(true);
  });

  it("refuse a month outside the 12, under that month", () => {
    const db = started();
    expect(saveSalesTexts(db, { "2026-09": "10" })).toEqual({
      "2026-09": "Only the 12 months before your Start date can be entered.",
    });
  });
});
