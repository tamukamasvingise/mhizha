import { beforeEach, describe, expect, it } from "vitest";
import { corrections, type Corrections } from "../corrections";
import type { Db } from "../db";
import { documents, type Documents } from "../documents";
import { openingBalances, setSalesBeforeStart } from "../opening";
import { noAddress, people, type People } from "../people";
import {
  payments,
  type PaymentInput,
  type Payments,
  type RefundInput,
} from "../payments";
import { emptyBusiness, saveBusinessDetails, startNew } from "../setup/store";
import { freshDb, signedUser } from "../testing";
import { money, rangeFor, rangeProblem, type Money } from ".";

// The Money tab (spec sections 3 and 6): money received, invoiced sales, money
// owed, and Deposits and Credit held, for any date range. Never profit or cash
// in hand. Applied Receipts are not new money. A Cancel counts on its day.

const day = (d: string) => Date.parse(`${d}T12:00:00Z`);
let now = day("2026-11-27");
let db: Db;
let p: People;
let d: Documents;
let pay: Payments;
let fix: Corrections;
let m: Money;
let tendai: string;
let kitchen: string;

const todayText = () => new Date(now).toISOString().slice(0, 10);

function invoice(
  cents: number,
  on = todayText(),
  more: { job?: string; due?: string } = {},
): string {
  now = day(on);
  const id = d.newInvoice(tendai);
  d.setJob(id, more.job ?? kitchen);
  d.setLines(id, [
    {
      priceListItemId: null,
      description: "Labour",
      unit: "",
      quantity: 1_000,
      unitPrice: cents,
    },
  ]);
  if (more.due) d.setDetails(id, { dueDate: more.due, orderNo: "" });
  d.issue(id);
  return id;
}

function acceptedQuotation(cents: number, on = todayText()): string {
  now = day(on);
  const id = d.newQuotation(tendai);
  d.setJob(id, kitchen);
  d.setLines(id, [
    {
      priceListItemId: null,
      description: "Labour",
      unit: "",
      quantity: 1_000,
      unitPrice: cents,
    },
  ]);
  d.issue(id);
  d.accept(id, on);
  return id;
}

const paid = (
  amount: number,
  parts: PaymentInput["parts"],
  more: Partial<PaymentInput> = {},
): PaymentInput => ({
  customerId: tendai,
  amount,
  dateReceived: todayText(),
  method: "cash",
  otherDescription: "",
  parts,
  separate: false,
  ...more,
});

const refundOf = (
  amount: number,
  more: Partial<RefundInput> = {},
): RefundInput => ({
  customerId: tendai,
  from: { kind: "credit" },
  amount,
  date: todayText(),
  method: "cash",
  otherDescription: "",
  reason: "Job dropped",
  ...more,
});

beforeEach(() => {
  now = day("2026-11-27");
  db = freshDb(() => now);
  startNew(db, "2026-01-01");
  saveBusinessDetails(
    db,
    { ...emptyBusiness(), name: "Demo Building Services" },
    "2026-01-01",
  );
  signedUser(db);
  p = people(db, () => todayText());
  tendai = p.addCustomer({
    kind: "person",
    name: "Tendai Moyo",
    phones: [{ number: "077 123 4567", tag: "" }],
    whatsapp: "",
    email: "",
    address: { ...noAddress, city: "Harare" },
    taxNumber: "",
    firstSiteName: "Home",
    note: "",
  });
  kitchen = p.addJob(tendai, {
    title: "Kitchen rewiring",
    siteId: p.sites(tendai)[0]!.id,
  });
  d = documents(db, () => now);
  pay = payments(db, () => now);
  fix = corrections(db, () => now);
  m = money(db, () => now);
});

const november = { from: "2026-11-01", to: "2026-11-30" };

describe("money received", () => {
  it("adds up the Payments received in the dates, by how they were paid", () => {
    const inv = invoice(50_000, "2026-10-20");
    now = day("2026-10-31");
    pay.record(paid(5_000, [{ invoiceId: inv, amount: 5_000 }]));
    now = day("2026-11-03");
    pay.record(paid(10_000, [{ invoiceId: inv, amount: 10_000 }]));
    now = day("2026-11-10");
    pay.record(
      paid(7_000, [{ invoiceId: inv, amount: 7_000 }], { method: "ecocash" }),
    );
    pay.record(
      paid(3_000, [{ invoiceId: inv, amount: 3_000 }], { method: "card" }),
    );
    pay.record(
      paid(2_000, [{ invoiceId: inv, amount: 2_000 }], {
        method: "bank-transfer",
      }),
    );
    const f = m.figures(november);
    expect(f.received).toBe(22_000);
    expect(f.payments).toBe(22_000);
    expect(f.refunds).toBe(0);
    expect(f.cancelled).toBe(0);
    expect(f.byMethod).toEqual([
      { name: "Cash", amount: 10_000 },
      { name: "Bank", amount: 5_000 },
      { name: "EcoCash", amount: 7_000 },
    ]);
    expect(m.figures({ from: "2026-10-01", to: "2026-10-31" }).received).toBe(
      5_000,
    );
  });

  it('takes off Refunds, and never counts "Deposit applied" or "Credit applied" Receipts as money received', () => {
    const q = acceptedQuotation(20_000, "2026-11-02");
    now = day("2026-11-03");
    pay.record(paid(6_000, [{ quotationId: q, amount: 6_000 }]));
    pay.record(paid(4_000, [], { toCredit: 4_000 }));
    now = day("2026-11-10");
    d.issue(d.invoiceFrom(q));
    now = day("2026-11-12");
    pay.refund(refundOf(1_500));
    const f = m.figures(november);
    expect(f.payments).toBe(10_000);
    expect(f.refunds).toBe(1_500);
    expect(f.received).toBe(8_500);
    expect(f.byMethod).toEqual([{ name: "Cash", amount: 8_500 }]);
  });

  it("takes off a Cancelled Payment on the day it is Cancelled, not the day it was received", () => {
    const inv = invoice(10_000, "2026-10-20");
    now = day("2026-10-25");
    const [rec] = pay.record(paid(4_000, [{ invoiceId: inv, amount: 4_000 }]));
    now = day("2026-11-05");
    fix.cancel(rec!, "Recorded twice");
    expect(m.figures({ from: "2026-10-01", to: "2026-10-31" }).received).toBe(
      4_000,
    );
    const nov = m.figures(november);
    expect([nov.payments, nov.cancelled, nov.received]).toEqual([
      0, 4_000, -4_000,
    ]);
    expect(m.figures({ from: "2026-10-01", to: "2026-11-30" }).received).toBe(
      0,
    );
  });
});

describe("invoiced sales", () => {
  it("adds up the Invoices issued in the dates (not Drafts or Quotations), and takes off a Cancelled one on the day it is Cancelled", () => {
    invoice(10_000, "2026-10-20");
    const nov = invoice(20_000, "2026-11-02");
    const draft = d.newInvoice(tendai);
    d.setLines(draft, [
      {
        priceListItemId: null,
        description: "Labour",
        unit: "",
        quantity: 1_000,
        unitPrice: 99_900,
      },
    ]);
    acceptedQuotation(77_700, "2026-11-04");
    expect(m.figures(november).sales).toEqual({
      issued: 20_000,
      cancelled: 0,
      net: 20_000,
    });
    now = day("2026-12-02");
    fix.cancel(nov, "Wrong Customer");
    expect(m.figures(november).sales).toEqual({
      issued: 20_000,
      cancelled: 0,
      net: 20_000,
    });
    expect(m.figures({ from: "2026-12-01", to: "2026-12-31" }).sales).toEqual({
      issued: 0,
      cancelled: 20_000,
      net: -20_000,
    });
    expect(m.figures({ from: "2026-10-01", to: "2026-12-31" }).sales.net).toBe(
      10_000,
    );
  });

  it("never counts Deposits, Write-offs or Opening balances as sales", () => {
    const q = acceptedQuotation(20_000, "2026-11-02");
    now = day("2026-11-03");
    pay.record(paid(6_000, [{ quotationId: q, amount: 6_000 }]));
    const inv = invoice(5_000, "2026-11-05");
    now = day("2026-11-20");
    fix.writeOff(inv, "Moved away");
    openingBalances(db, () => now).add({
      customerId: tendai,
      kind: "owed",
      oldNumber: "",
      oldDate: null,
      amount: 3_000,
      note: "",
      jobId: null,
    });
    expect(m.figures({ from: "2026-01-01", to: "2026-11-30" }).sales.net).toBe(
      5_000,
    );
  });
});

describe("money owed and money held", () => {
  it("shows what Customers owe, and the Deposits and Credit held, on the last day of the dates", () => {
    const q = acceptedQuotation(20_000, "2026-10-02");
    now = day("2026-10-03");
    pay.record(paid(6_000, [{ quotationId: q, amount: 6_000 }]));
    const inv = invoice(10_000, "2026-10-10");
    now = day("2026-11-05");
    pay.record(
      paid(12_000, [{ invoiceId: inv, amount: 10_000 }], { toCredit: 2_000 }),
    );
    expect(m.figures({ from: "2026-10-01", to: "2026-10-31" }).on).toEqual({
      date: "2026-10-31",
      owed: 10_000,
      deposits: 6_000,
      credit: 0,
    });
    expect(m.figures(november).on).toEqual({
      date: "2026-11-30",
      owed: 0,
      deposits: 6_000,
      credit: 2_000,
    });
  });
});

describe("date ranges", () => {
  it("offers this month, last month and this year, up to today", () => {
    expect(rangeFor("this-month", "2026-03-15")).toEqual({
      from: "2026-03-01",
      to: "2026-03-15",
    });
    expect(rangeFor("last-month", "2026-03-15")).toEqual({
      from: "2026-02-01",
      to: "2026-02-28",
    });
    expect(rangeFor("last-month", "2026-01-31")).toEqual({
      from: "2025-12-01",
      to: "2025-12-31",
    });
    expect(rangeFor("this-year", "2026-03-15")).toEqual({
      from: "2026-01-01",
      to: "2026-03-15",
    });
  });

  it("refuses chosen dates that run backwards", () => {
    expect(rangeProblem({ from: "2026-03-02", to: "2026-03-01" })).toBe(
      "The From date is after the To date. Pick dates the right way round.",
    );
    expect(rangeProblem({ from: "2026-03-01", to: "2026-03-01" })).toBeNull();
  });
});

describe("VAT threshold", () => {
  const job = (title: string) =>
    p.addJob(tendai, { title, siteId: p.sites(tendai)[0]!.id });

  it("adds up the last 12 months of sales, each at the earlier of Invoice issued or work finished", () => {
    const gate = job("Gate");
    invoice(1_000, "2026-01-08");
    invoice(2_000, "2026-01-12");
    now = day("2026-01-15");
    p.markDone(gate, "2026-01-09");
    invoice(4_000, "2026-01-20", { job: gate });
    const late = job("Borehole");
    invoice(8_000, "2026-02-01", { job: late });
    now = day("2026-03-01");
    p.markDone(late, "2026-03-01");
    now = day("2027-01-10");
    // The 12 months are 11 January 2026 to 10 January 2027.
    expect(m.vat()).toMatchObject({
      from: "2026-01-11",
      to: "2027-01-10",
      total: 10_000,
    });
  });

  it("counts 12 months to the day across 28 and 29 February", () => {
    const windows: [string, string][] = [
      ["2028-02-29", "2027-03-01"],
      ["2028-02-28", "2027-03-01"],
      ["2028-03-01", "2027-03-02"],
      ["2029-02-28", "2028-03-01"],
      ["2029-03-01", "2028-03-02"],
      ["2027-02-28", "2026-03-01"],
    ];
    for (const [to, from] of windows) {
      now = day(to);
      expect(m.vat()).toMatchObject({ from, to });
    }
  });

  it("counts a sale on the first day of a leap-year window", () => {
    invoice(3_000, "2027-03-01");
    now = day("2028-02-29");
    expect(m.vat().total).toBe(3_000);
  });

  it("leaves out Cancelled Invoices, Quotations, Deposits and Opening balances", () => {
    const q = acceptedQuotation(50_000, "2026-11-01");
    now = day("2026-11-02");
    pay.record(paid(20_000, [{ quotationId: q, amount: 20_000 }]));
    openingBalances(db, () => now).add({
      customerId: tendai,
      kind: "owed",
      oldNumber: "",
      oldDate: null,
      amount: 30_000,
      note: "",
      jobId: null,
    });
    const wrong = invoice(7_000, "2026-11-03");
    now = day("2026-11-04");
    fix.cancel(wrong, "Wrong Customer");
    invoice(5_000, "2026-11-05");
    expect(m.vat().total).toBe(5_000);
  });

  it("counts the sales entered for the months before the Start date while they are in the 12 months", () => {
    setSalesBeforeStart(db, {
      "2025-10": 100_000,
      "2025-11": 200_000,
      "2025-12": 400_000,
    });
    now = day("2026-11-27");
    expect(m.vat()).toMatchObject({
      from: "2025-11-28",
      total: 600_000,
      beforeStartBlank: false,
    });
    now = day("2026-12-01");
    expect(m.vat().total).toBe(400_000);
  });

  it("says so when the months before the Start date were left blank, only while they fall in the 12 months", () => {
    expect(m.vat().beforeStartBlank).toBe(true);
    setSalesBeforeStart(db, { "2025-12": 0 });
    expect(m.vat().beforeStartBlank).toBe(false);
    setSalesBeforeStart(db, { "2025-12": null });
    now = day("2027-01-01");
    expect(m.vat().beforeStartBlank).toBe(false);
  });

  it("warns once on reaching US$20,000 and once on going above US$25,000", () => {
    setSalesBeforeStart(db, { "2025-12": 1_999_999 });
    expect(m.vat()).toMatchObject({ level: null, onHome: false });
    invoice(1, "2026-11-27");
    expect(m.vat()).toMatchObject({
      total: 2_000_000,
      level: "reached",
      onHome: true,
    });
    m.gotIt();
    expect(m.vat()).toMatchObject({ level: "reached", onHome: false });
    invoice(500_000, "2026-11-28");
    expect(m.vat()).toMatchObject({
      total: 2_500_000,
      level: "reached",
      onHome: false,
    });
    invoice(1, "2026-11-29");
    expect(m.vat()).toMatchObject({ level: "over", onHome: true });
    m.gotIt();
    expect(m.vat()).toMatchObject({ level: "over", onHome: false });
  });

  it("does not warn about US$20,000 again once the User has seen the warning above US$25,000", () => {
    setSalesBeforeStart(db, { "2025-12": 3_000_000 });
    expect(m.vat()).toMatchObject({ level: "over", onHome: true });
    m.gotIt();
    now = day("2027-01-01");
    invoice(2_100_000, "2027-01-01");
    expect(m.vat()).toMatchObject({ level: "reached", onHome: false });
  });
});
