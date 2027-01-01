import { beforeEach, describe, expect, it } from "vitest";
import { ACCOUNT, accountBalance } from "../core";
import { corrections, type Corrections } from "../corrections";
import type { Db } from "../db";
import { documents, type Documents } from "../documents";
import { customerOwes, readJournal, postEntry } from "../ledger";
import { money, type Money } from "../money";
import { noAddress, people, type People } from "../people";
import { payments, type PaymentInput, type Payments } from "../payments";
import {
  choosePeriod,
  emptyBusiness,
  saveBusinessDetails,
  startNew,
} from "../setup/store";
import { runChecks } from "../health/checks";
import { freshDb, signedUser } from "../testing";
import { ADJUSTMENT_SOURCE, review, type Review, type ReviewItem } from ".";

// The Review (spec section 9): at the end of each Accounting period, plain
// sentences with buttons that use only existing actions; done in parts, never
// blocking work, each answer kept with its date. And the hidden period-end
// adjustments, which never change Documents, balances, sales shown or VAT.

const day = (d: string) => Date.parse(`${d}T12:00:00Z`);
let now = day("2026-10-01");
let db: Db;
let p: People;
let d: Documents;
let pay: Payments;
let fix: Corrections;
let m: Money;
let r: Review;
let tendai: string;
let kitchen: string;

const todayText = () => new Date(now).toISOString().slice(0, 10);
const on = (date: string) => {
  now = day(date);
};

function invoice(
  cents: number,
  date: string,
  more: { job?: string; due?: string; discount?: number } = {},
): string {
  on(date);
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

function acceptedQuotation(cents: number, date: string, discount = 0): string {
  on(date);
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
  if (discount) d.setDiscount(id, { kind: "amount", cents: discount });
  d.issue(id);
  d.accept(id, date);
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

const keys = (items: ReviewItem[]) => items.map((x) => x.key);
const sentences = (items: ReviewItem[]) => items.map((x) => x.sentence);
const adjustments = () =>
  readJournal(db).filter((e) => e.source.kind === ADJUSTMENT_SOURCE);
const hidden = (onOrBefore?: string) => ({
  unearned: accountBalance(
    readJournal(db),
    ACCOUNT.unearnedIncome,
    onOrBefore ? { onOrBefore } : {},
  ),
  unbilled: accountBalance(
    readJournal(db),
    ACCOUNT.unbilledWork,
    onOrBefore ? { onOrBefore } : {},
  ),
  sales: accountBalance(
    readJournal(db),
    ACCOUNT.sales,
    onOrBefore ? { onOrBefore } : {},
  ),
});

beforeEach(() => {
  now = day("2026-10-01");
  db = freshDb(() => now);
  startNew(db, "2026-10-01");
  saveBusinessDetails(
    db,
    { ...emptyBusiness(), name: "Demo Building Services" },
    "2026-10-01",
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
  r = review(db, () => now);
});

describe("the Review card on Home", () => {
  it("is not there before the first Accounting period ends", () => {
    on("2026-10-20");
    p.markDone(kitchen, "2026-10-20");
    expect(r.sweep()).toBeNull();
    expect(r.current()).toBeNull();
  });

  it('says "Your October review is ready: 1 item" once October has ended', () => {
    on("2026-10-20");
    p.markDone(kitchen, "2026-10-20");
    on("2026-11-02");
    expect(r.sweep()).toEqual({
      title: "Your October review is ready: 1 item",
      periodName: "October",
      count: 1,
    });
  });

  it("names a period of 3 months by its months", () => {
    choosePeriod(db, { every: 3, yearStarts: 1 }, "2026-10-01");
    on("2026-10-20");
    p.markDone(kitchen, "2026-10-20");
    on("2027-01-05");
    expect(r.sweep()?.title).toBe(
      "Your October to December review is ready: 1 item",
    );
  });

  it("goes when every item is answered, and the Review can still be opened", () => {
    on("2026-10-20");
    p.markDone(kitchen, "2026-10-20");
    on("2026-11-02");
    const [item] = r.current()!.items;
    r.answer(item!.key, "No charge");
    expect(r.sweep()).toBeNull();
    const open = r.current()!;
    expect(open.items).toEqual([]);
    expect(open.finishedOn).toBe("2026-11-02");
    expect(open.name).toBe("October");
  });
});

describe("items found", () => {
  it("a Job finished with no Invoice: Make Invoice, No charge, Remind me later", () => {
    on("2026-10-20");
    p.markDone(kitchen, "2026-10-20");
    on("2026-11-02");
    const [item] = r.current()!.items;
    expect(item!.sentence).toBe(
      "Kitchen rewiring for Tendai Moyo is finished, but has no Invoice.",
    );
    expect(item!.actions.map((a) => a.label)).toEqual([
      "Make Invoice",
      "No charge",
      "Remind me later",
    ]);
  });

  it("a Job invoiced but not marked finished: Finished, Still working", () => {
    invoice(20_000, "2026-10-10", { due: "2026-12-31" });
    on("2026-11-02");
    const items = r.current()!.items;
    expect(sentences(items)).toEqual([
      "Kitchen rewiring for Tendai Moyo has an Invoice, but is not marked finished.",
    ]);
    expect(items[0]!.actions.map((a) => a.label)).toEqual([
      "Finished",
      "Still working",
    ]);
  });

  it("an open Job with nothing recorded for 60 days: Finished, Still working, Dropped", () => {
    on("2026-12-02");
    const items = r.current()!.items;
    expect(r.current()!.name).toBe("November");
    expect(sentences(items)).toEqual([
      "Nothing has been recorded on Kitchen rewiring for Tendai Moyo for 60 days.",
    ]);
    expect(items[0]!.actions.map((a) => a.label)).toEqual([
      "Finished",
      "Still working",
      "Dropped",
    ]);
    r.act(items[0]!, items[0]!.actions[2]!);
    expect(p.job(kitchen).status).toBe("dropped");
    expect(r.current()!.items).toEqual([]);
  });

  it("an overdue Invoice: Payment received, Call, Never going to pay, Still waiting", () => {
    const inv = invoice(20_000, "2026-10-10", { due: "2026-10-20" });
    p.markDone(kitchen, "2026-10-10");
    on("2026-11-02");
    const items = r.current()!.items;
    expect(sentences(items)).toEqual([
      "INV-0001 to Tendai Moyo is overdue: US$200.00 owed since 20 Oct 2026.",
    ]);
    expect(items[0]!.actions.map((a) => a.label)).toEqual([
      "Payment received",
      "Call",
      "Never going to pay",
      "Still waiting",
    ]);
    expect(items[0]!.actions[2]).toMatchObject({
      kind: "write-off",
      invoiceId: inv,
    });
  });

  it("a Deposit held on a finished Job: Use on an Invoice, Keep as Credit, Refund", () => {
    const quo = acceptedQuotation(50_000, "2026-10-05");
    pay.record(paid(10_000, [{ quotationId: quo, amount: 10_000 }]));
    on("2026-10-20");
    p.markDone(kitchen, "2026-10-20");
    on("2026-11-02");
    const items = r.current()!.items.filter((x) => x.key.startsWith("deposit"));
    expect(sentences(items)).toEqual([
      "You hold a Deposit of US$100.00 from Tendai Moyo on QUO-0001, and its Job is finished.",
    ]);
    expect(items[0]!.actions.map((a) => a.label)).toEqual([
      "Use on an Invoice",
      "Keep as Credit",
      "Refund",
    ]);
    r.act(items[0]!, items[0]!.actions[1]!);
    expect(pay.creditHeld(tendai)).toBe(10_000);
    expect(
      r.current()!.items.filter((x) => x.key.startsWith("deposit")),
    ).toEqual([]);
  });

  it("Credit held while money is owed: Apply Credit, Leave", () => {
    const one = invoice(10_000, "2026-10-05", { due: "2026-12-31" });
    pay.record(
      paid(15_000, [{ invoiceId: one, amount: 10_000 }], { toCredit: 5_000 }),
    );
    const bathroom = p.addJob(tendai, {
      title: "Bathroom",
      siteId: p.sites(tendai)[0]!.id,
    });
    invoice(20_000, "2026-10-06", { due: "2026-12-31", job: bathroom });
    on("2026-10-20");
    p.markDone(kitchen, "2026-10-20");
    p.markDone(bathroom, "2026-10-20");
    on("2026-11-02");
    const items = r.current()!.items.filter((x) => x.key.startsWith("credit"));
    expect(sentences(items)).toEqual([
      "You hold US$50.00 Credit for Tendai Moyo, who owes you US$200.00.",
    ]);
    r.act(items[0]!, items[0]!.actions[0]!);
    expect(pay.creditHeld(tendai)).toBe(0);
  });

  it("two Payments that look the same: Both are real is kept in later periods too", () => {
    const one = invoice(10_000, "2026-10-05", { due: "2026-12-31" });
    p.markDone(kitchen, "2026-10-05");
    on("2026-10-06");
    pay.record(paid(2_000, [{ invoiceId: one, amount: 2_000 }]));
    pay.record(paid(2_000, [{ invoiceId: one, amount: 2_000 }]));
    on("2026-11-02");
    const items = r.current()!.items;
    expect(sentences(items)).toEqual([
      "Two Payments from Tendai Moyo look the same: US$20.00 in Cash on 6 Oct 2026 (REC-0001 and REC-0002).",
    ]);
    expect(items[0]!.actions.map((a) => a.label)).toEqual([
      "Both are real",
      "Cancel one",
    ]);
    r.act(items[0]!, items[0]!.actions[0]!);
    on("2026-12-02");
    expect(
      keys(r.current()!.items).filter((k) => k.startsWith("payments")),
    ).toEqual([]);
  });

  it("two Invoices that look the same: Both are real, Cancel one", () => {
    invoice(10_000, "2026-10-05", { due: "2026-12-31" });
    invoice(10_000, "2026-10-07", { due: "2026-12-31" });
    p.markDone(kitchen, "2026-10-07");
    on("2026-11-02");
    const items = r.current()!.items;
    expect(sentences(items)).toEqual([
      "Two Invoices to Tendai Moyo look the same: US$100.00 for Kitchen rewiring (INV-0001 and INV-0002).",
    ]);
    expect(items[0]!.actions.map((a) => a.label)).toEqual([
      "Both are real",
      "Cancel one",
    ]);
  });

  it("a Draft never issued: Finish, Delete, Keep", () => {
    on("2026-10-08");
    const draft = d.newInvoice(tendai);
    p.markDropped(kitchen);
    on("2026-11-02");
    const items = r.current()!.items;
    expect(sentences(items)).toEqual([
      "A Draft Invoice for Tendai Moyo was never issued.",
    ]);
    expect(items[0]!.actions.map((a) => a.label)).toEqual([
      "Finish",
      "Delete",
      "Keep",
    ]);
    r.act(items[0]!, items[0]!.actions[1]!);
    expect(d.list({ filter: "drafts" }).map((x) => x.id)).not.toContain(draft);
  });
});

describe("answers", () => {
  it("are kept with their date and not asked again in that period", () => {
    invoice(20_000, "2026-10-10", { due: "2026-12-31" });
    on("2026-11-02");
    const [item] = r.current()!.items;
    r.act(item!, item!.actions[1]!);
    expect(r.answers()).toEqual([
      {
        periodStart: "2026-10-01",
        key: item!.key,
        answer: "Still working",
        answeredOn: "2026-11-02",
      },
    ]);
    expect(r.current()!.items).toEqual([]);
  });

  it("can be given in parts: what is left stays, and work goes on meanwhile", () => {
    invoice(20_000, "2026-10-10", { due: "2026-12-31" });
    on("2026-10-12");
    d.newInvoice(tendai);
    on("2026-11-02");
    expect(r.sweep()?.count).toBe(2);
    const [first] = r.current()!.items;
    r.act(first!, first!.actions.at(-1)!);
    expect(r.sweep()?.count).toBe(1);
    expect(() => invoice(5_000, "2026-11-03")).not.toThrow();
  });

  it("Finished asks for the date work finished and marks the Job Done", () => {
    invoice(20_000, "2026-10-10", { due: "2026-12-31" });
    on("2026-11-02");
    const [item] = r.current()!.items;
    r.act(item!, item!.actions[0]!, { finishedOn: "2026-10-25" });
    expect(p.job(kitchen)).toMatchObject({
      status: "done",
      finishedOn: "2026-10-25",
    });
    expect(r.current()!.items).toEqual([]);
  });

  it("Remind me later is asked again in the next period; No charge never again", () => {
    on("2026-10-20");
    p.markDone(kitchen, "2026-10-20");
    on("2026-11-02");
    const [item] = r.current()!.items;
    r.act(item!, item!.actions[2]!);
    expect(r.current()!.items).toEqual([]);
    on("2026-12-02");
    const [again] = r.current()!.items;
    expect(again!.key).toBe(item!.key);
    r.act(again!, again!.actions[1]!);
    on("2027-01-02");
    expect(r.current()!.items).toEqual([]);
  });
});

describe("period-end adjustments", () => {
  const finishOctober = () => {
    on("2026-11-02");
    for (const item of r.current()!.items) r.answer(item.key, "Still working");
    r.sweep();
  };

  it("invoiced but not finished: Sales to Unearned income on the last day, reversed on the first day of the next", () => {
    invoice(20_000, "2026-10-10", { due: "2026-12-31" });
    finishOctober();
    const entries = adjustments();
    expect(entries.map((e) => e.accountingDate)).toEqual([
      "2026-10-31",
      "2026-11-01",
    ]);
    expect(hidden("2026-10-31")).toEqual({
      unearned: 20_000,
      unbilled: 0,
      sales: 0,
    });
    expect(hidden("2026-11-01")).toEqual({
      unearned: 0,
      unbilled: 0,
      sales: 20_000,
    });
  });

  it("finished but not invoiced: the accepted Quotation after Discount less what was invoiced", () => {
    acceptedQuotation(50_000, "2026-10-05", 5_000);
    on("2026-10-20");
    p.markDone(kitchen, "2026-10-20");
    on("2026-11-02");
    for (const item of r.current()!.items)
      r.answer(item.key, "Remind me later");
    r.sweep();
    expect(hidden("2026-10-31")).toEqual({
      unearned: 0,
      unbilled: 45_000,
      sales: 45_000,
    });
    expect(hidden()).toEqual({ unearned: 0, unbilled: 0, sales: 0 });
  });

  it("finished but not invoiced: the Invoice itself once it is issued", () => {
    acceptedQuotation(50_000, "2026-10-05");
    on("2026-10-20");
    p.markDone(kitchen, "2026-10-20");
    invoice(48_000, "2026-11-01", { due: "2026-12-31" });
    on("2026-11-02");
    for (const item of r.current()!.items) r.answer(item.key, "Still waiting");
    r.sweep();
    expect(hidden("2026-10-31").unbilled).toBe(48_000);
  });

  it("with no Invoice and no Quotation, no amount is guessed; No charge posts nothing", () => {
    on("2026-10-20");
    p.markDone(kitchen, "2026-10-20");
    on("2026-11-02");
    const [item] = r.current()!.items;
    r.act(item!, item!.actions[1]!);
    expect(r.current()!.finishedOn).toBe("2026-11-02");
    expect(adjustments()).toEqual([]);
  });

  it("wait for the Review, or post from what is known at the end of the next period", () => {
    invoice(20_000, "2026-10-10", { due: "2027-02-28" });
    on("2026-11-15");
    r.sweep();
    expect(adjustments()).toEqual([]);
    on("2026-12-01");
    r.sweep();
    expect(adjustments().map((e) => e.accountingDate)).toEqual([
      "2026-10-31",
      "2026-11-01",
    ]);
    r.sweep();
    expect(adjustments()).toHaveLength(2);
  });

  it("are posted again with the same dates when the facts change while the period is open", () => {
    invoice(20_000, "2026-10-10", { due: "2026-12-31" });
    finishOctober();
    on("2026-11-05");
    p.markDone(kitchen, "2026-10-25");
    r.sweep();
    expect(hidden("2026-10-31")).toEqual({
      unearned: 0,
      unbilled: 0,
      sales: 20_000,
    });
    expect(hidden()).toEqual({ unearned: 0, unbilled: 0, sales: 20_000 });
    expect(
      adjustments().every((e) =>
        ["2026-10-31", "2026-11-01"].includes(e.accountingDate),
      ),
    ).toBe(true);
  });

  it("never change Documents, balances, the sales shown or the VAT total", () => {
    const inv = invoice(20_000, "2026-10-10", { due: "2026-12-31" });
    on("2026-10-15");
    pay.record(paid(5_000, [{ invoiceId: inv, amount: 5_000 }]));
    on("2026-11-02");
    const before = {
      doc: JSON.stringify(d.issued(inv)),
      owes: customerOwes(db, tendai),
      figures: JSON.stringify(
        m.figures({ from: "2026-10-01", to: "2026-11-30" }),
      ),
      vat: m.vat().total,
    };
    for (const item of r.current()!.items) r.answer(item.key, "Still working");
    r.sweep();
    expect(adjustments().length).toBeGreaterThan(0);
    expect({
      doc: JSON.stringify(d.issued(inv)),
      owes: customerOwes(db, tendai),
      figures: JSON.stringify(
        m.figures({ from: "2026-10-01", to: "2026-11-30" }),
      ),
      vat: m.vat().total,
    }).toEqual(before);
  });

  it("take a Cancel or Write-off made before the period end off what is unearned", () => {
    const one = invoice(20_000, "2026-10-10", { due: "2026-12-31" });
    const two = invoice(30_000, "2026-10-11", { due: "2026-12-31" });
    on("2026-10-20");
    fix.cancel(one, "Wrong price");
    fix.writeOff(two, "Customer left the country");
    finishOctober();
    expect(hidden("2026-10-31").unearned).toBe(0);
  });

  it("are checked on open: hidden accounts only, each reversed on the first day of the next period", () => {
    invoice(20_000, "2026-10-10", { due: "2026-12-31" });
    finishOctober();
    const check = () =>
      runChecks(db).find((x) => x.name.startsWith("Period-end adjustments"))!;
    expect(check().outcome).toBe("passed");
    expect(runChecks(db).filter((x) => x.outcome === "failed")).toEqual([]);
    const stray = postEntry(db, {
      accountingDate: "2026-11-30",
      recordedAt: new Date(now).toISOString(),
      source: { kind: ADJUSTMENT_SOURCE, id: kitchen },
      lines: [
        { account: ACCOUNT.sales, side: "debit", amount: 100 },
        { account: ACCOUNT.unearnedIncome, side: "credit", amount: 100 },
      ],
      adjustment: true,
    });
    expect(check()).toMatchObject({ outcome: "failed", recordIds: [stray] });
  });
});
