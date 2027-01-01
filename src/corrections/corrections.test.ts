import { beforeEach, describe, expect, it } from "vitest";
import { customerBalances, InputError } from "../core";
import type { Db } from "../db";
import { documents, type Documents } from "../documents";
import { runChecks } from "../health/checks";
import { readJournal } from "../ledger";
import { openingBalances } from "../opening";
import { noAddress, people, type People } from "../people";
import { payments, type PaymentInput, type Payments } from "../payments";
import { emptyBusiness, saveBusinessDetails, startNew } from "../setup/store";
import { freshDb, signedUser } from "../testing";
import { corrections, type Corrections } from ".";

// Cancel, Cancel and replace, and Write-off (spec sections 6 and 9): a
// mistake on an Issued Document is put right by Cancelling it, with a reason,
// on the day it is made: the exact reverse is posted and nothing is erased. A
// remainder that will never be paid is written off, and can be undone.

const day = (d: string) => Date.parse(`${d}T12:00:00Z`);
let now = day("2026-11-27");
let db: Db;
let p: People;
let d: Documents;
let pay: Payments;
let fix: Corrections;
let tendai: string;
let kitchen: string;

function problems(fn: () => unknown): Record<string, string> {
  try {
    fn();
  } catch (e) {
    if (e instanceof InputError) return e.problems;
    throw e;
  }
  throw new Error("expected an InputError");
}

const todayText = () => new Date(now).toISOString().slice(0, 10);
const balances = () => customerBalances(readJournal(db), tendai);
const failed = () => runChecks(db).filter((r) => r.outcome === "failed");

function invoice(cents: number, on = todayText()): string {
  now = day(on);
  const id = d.newInvoice(tendai);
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

const cash = (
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
});

describe("cancelling an Invoice", () => {
  it("needs a reason, counts on the day it is made, and posts the exact reverse", () => {
    const inv = invoice(10_000, "2026-11-02");
    now = day("2026-11-20");
    expect(problems(() => fix.cancel(inv, "  ")).reason).toBe(
      "Say why it is cancelled.",
    );
    fix.cancel(inv, "Issued to the wrong Customer");
    const issued = d.issued(inv);
    expect(issued.status).toBe("cancelled");
    expect(issued.cancelled).toEqual({
      date: "2026-11-20",
      reason: "Issued to the wrong Customer",
      replacedBy: null,
      replacementId: null,
    });
    const journal = readJournal(db);
    expect(
      journal.map((e) => [
        e.accountingDate,
        e.lines.map((l) => [l.account, l.side, l.amount]),
      ]),
    ).toEqual([
      [
        "2026-11-02",
        [
          ["1100", "debit", 10_000],
          ["4000", "credit", 10_000],
        ],
      ],
      [
        "2026-11-20",
        [
          ["1100", "credit", 10_000],
          ["4000", "debit", 10_000],
        ],
      ],
    ]);
    expect(journal[1]!.reverses).toBe(journal[0]!.id);
    expect(balances()).toEqual({ owes: 0, depositsHeld: 0, creditHeld: 0 });
    expect(d.list().find((x) => x.id === inv)!.status).toBe("cancelled");
    expect(problems(() => fix.cancel(inv, "Again")).reason).toBe(
      "INV-0001 is already Cancelled.",
    );
    expect(failed()).toEqual([]);
  });
});

describe("cancelling an Invoice with money on it", () => {
  it("keeps its Payments and money Receipts, and the money paid on it becomes Credit", () => {
    const inv = invoice(10_000, "2026-11-02");
    now = day("2026-11-05");
    const [rec] = pay.record(cash(4_000, [{ invoiceId: inv, amount: 4_000 }]));
    now = day("2026-11-20");
    fix.cancel(inv, "Wrong amount");
    expect(pay.receipt(rec!).cancelled).toBeNull();
    expect(d.list().find((x) => x.id === rec)!.status).toBe("received");
    expect(balances()).toEqual({ owes: 0, depositsHeld: 0, creditHeld: 4_000 });
    expect(pay.creditHeld(tendai)).toBe(4_000);
    expect(pay.refundSources(tendai)).toEqual([
      { kind: "credit", title: "Credit", held: 4_000, method: "cash" },
    ]);
    expect(failed()).toEqual([]);
  });

  it('cancels its "Deposit applied" Receipt and returns the money to the Deposit on its Quotation', () => {
    const q = acceptedQuotation(10_000, "2026-11-02");
    now = day("2026-11-03");
    pay.record(cash(3_000, [{ quotationId: q, amount: 3_000 }]));
    now = day("2026-11-10");
    const inv = d.invoiceFrom(q);
    d.issue(inv);
    const applied = d
      .list({ filter: "receipts" })
      .find((x) => x.status === "applied")!;
    now = day("2026-11-20");
    fix.cancel(inv, "Wrong lines");
    expect(pay.receipt(applied.id).cancelled).toEqual({
      date: "2026-11-20",
      reason: "Its Invoice INV-0001 was cancelled.",
      replacedBy: null,
      replacementId: null,
    });
    expect(d.quotation(q).depositHeld).toBe(3_000);
    expect(d.quotation(q).invoiced).toBe(0);
    expect(balances()).toEqual({ owes: 0, depositsHeld: 3_000, creditHeld: 0 });
    expect(failed()).toEqual([]);
  });

  it('cancels its "Credit applied" Receipt and gives the Credit back', () => {
    now = day("2026-11-03");
    pay.record(cash(2_000, [], { toCredit: 2_000 }));
    const inv = invoice(5_000, "2026-11-05");
    const applied = pay.applyCredit(inv, 2_000);
    now = day("2026-11-20");
    fix.cancel(inv, "Duplicate");
    expect(pay.receipt(applied).cancelled?.reason).toBe(
      "Its Invoice INV-0001 was cancelled.",
    );
    expect(balances()).toEqual({ owes: 0, depositsHeld: 0, creditHeld: 2_000 });
    expect(pay.creditHeld(tendai)).toBe(2_000);
    expect(failed()).toEqual([]);
  });

  it("undoes its Write-off", () => {
    const inv = invoice(10_000, "2026-11-02");
    now = day("2026-11-05");
    pay.record(cash(4_000, [{ invoiceId: inv, amount: 4_000 }]));
    now = day("2026-11-10");
    const wo = fix.writeOff(inv, "Customer left the country");
    now = day("2026-11-20");
    fix.cancel(inv, "Wrong amount");
    expect(fix.writeOffs(inv)).toEqual([
      expect.objectContaining({
        id: wo,
        amount: 6_000,
        undoneOn: "2026-11-20",
        undoReason: "INV-0001 was cancelled: Wrong amount",
      }),
    ]);
    expect(balances()).toEqual({ owes: 0, depositsHeld: 0, creditHeld: 4_000 });
    expect(failed()).toEqual([]);
  });

  it("frees its Quotation: its share of the Discount and what it invoiced", () => {
    const q = acceptedQuotation(10_000, "2026-11-02");
    const inv = d.invoiceFrom(q);
    d.issue(inv);
    fix.cancel(inv, "Wrong Job");
    expect(d.quotation(q).remaining).toBe(10_000);
    expect(fix.cancelCheck(q).blockers).toEqual([]);
  });
});

describe("Cancel and replace", () => {
  it("opens a Draft copy that replaces the Invoice, and suggests the money it released", () => {
    const inv = invoice(10_000, "2026-11-02");
    now = day("2026-11-05");
    pay.record(cash(4_000, [{ invoiceId: inv, amount: 4_000 }]));
    now = day("2026-11-20");
    const draft = fix.cancelAndReplace(inv, "Wrong price");
    const copy = d.draft(draft);
    expect([
      copy.customerId,
      copy.jobId,
      copy.replacesId,
      copy.lines.map((l) => [l.description, l.unitPrice]),
    ]).toEqual([tendai, kitchen, inv, [["Labour", 10_000]]]);
    expect(fix.replacement(draft)).toEqual({
      replacesId: inv,
      replaces: "INV-0001",
      releasedCredit: 4_000,
      releasedDeposit: 0,
      creditHeld: 4_000,
    });
    expect(d.issued(inv).cancelled).toMatchObject({
      replacedBy: null,
      replacementId: draft,
    });
    d.setLines(draft, [
      {
        priceListItemId: null,
        description: "Labour",
        unit: "",
        quantity: 1_000,
        unitPrice: 9_000,
      },
    ]);
    d.issue(draft, { credit: 4_000 });
    expect(d.issued(inv).cancelled).toMatchObject({ replacedBy: "INV-0002" });
    expect(d.issued(draft).status).toBe("part-paid");
    expect(balances()).toEqual({ owes: 5_000, depositsHeld: 0, creditHeld: 0 });
    expect(failed()).toEqual([]);
  });

  it("keeps the Quotation, its Discount share and its Deposit, applied again at issue", () => {
    const q = acceptedQuotation(10_000, "2026-11-02");
    now = day("2026-11-03");
    pay.record(cash(3_000, [{ quotationId: q, amount: 3_000 }]));
    const inv = d.invoiceFrom(q);
    d.issue(inv);
    const draft = fix.cancelAndReplace(inv, "Wrong date");
    expect(d.draft(draft).quotationId).toBe(q);
    expect(fix.replacement(draft)).toMatchObject({
      releasedDeposit: 3_000,
      releasedCredit: 0,
    });
    d.issue(draft);
    expect(balances()).toEqual({ owes: 7_000, depositsHeld: 0, creditHeld: 0 });
    expect(failed()).toEqual([]);
  });
});

describe("cancelling a money Receipt", () => {
  it("cancels its Payment and reopens the Invoices it paid", () => {
    const a = invoice(3_000, "2026-11-02");
    const b = invoice(5_000, "2026-11-03");
    now = day("2026-11-05");
    const [rec] = pay.record(
      cash(6_000, [
        { invoiceId: a, amount: 3_000 },
        { invoiceId: b, amount: 3_000 },
      ]),
    );
    now = day("2026-11-20");
    expect(fix.cancelCheck(rec!)).toMatchObject({
      number: "REC-0001",
      kind: "money-receipt",
      blockers: [],
    });
    fix.cancel(rec!, "Recorded for the wrong Customer");
    expect(pay.receipt(rec!).cancelled).toMatchObject({
      date: "2026-11-20",
      reason: "Recorded for the wrong Customer",
    });
    expect(d.list().find((x) => x.id === rec)!.status).toBe("cancelled");
    expect(pay.owing(tendai).map((o) => o.owed)).toEqual([3_000, 5_000]);
    expect(balances()).toEqual({ owes: 8_000, depositsHeld: 0, creditHeld: 0 });
    const last = readJournal(db).at(-1)!;
    expect([last.accountingDate, last.reverses !== undefined]).toEqual([
      "2026-11-20",
      true,
    ]);
    expect(failed()).toEqual([]);
  });

  it("takes back what it paid early, and what it kept as Credit", () => {
    const inv = invoice(5_000, "2026-11-10");
    now = day("2026-11-12");
    const [rec] = pay.record(
      cash(6_000, [{ invoiceId: inv, amount: 5_000 }], {
        dateReceived: "2026-11-08",
        toCredit: 1_000,
      }),
    );
    fix.cancel(rec!, "Cheque bounced");
    expect(balances()).toEqual({ owes: 5_000, depositsHeld: 0, creditHeld: 0 });
    expect(failed()).toEqual([]);
  });

  it("is refused while its money is used or refunded, listing what to undo first", () => {
    const q = acceptedQuotation(10_000, "2026-11-02");
    now = day("2026-11-03");
    const [rec] = pay.record(
      cash(5_000, [{ quotationId: q, amount: 3_000 }], { toCredit: 2_000 }),
    );
    const inv = d.invoiceFrom(q);
    d.issue(inv, { deposit: 1_000 });
    const applied = d
      .list({ filter: "receipts" })
      .find((x) => x.status === "applied")!.id;
    const ref = pay.refund({
      customerId: tendai,
      from: { kind: "credit" },
      amount: 500,
      date: todayText(),
      method: "cash",
      otherDescription: "",
      reason: "Asked for it back",
    });
    expect(fix.cancelCheck(rec!).blockers).toEqual([
      {
        text: "REC-0002 applied US$10.00 of the Deposit on QUO-0001 to INV-0001. Cancel REC-0002 first.",
        documentId: applied,
      },
      {
        text: "REF-0001 refunded US$5.00 of the Credit from this Payment. Cancel REF-0001 first.",
        documentId: ref,
      },
    ]);
    expect(problems(() => fix.cancel(rec!, "Mistake")).uses).toMatch(
      /^Undo these first: REC-0002 applied/,
    );
    expect(pay.receipt(rec!).cancelled).toBeNull();
    fix.cancel(applied, "Applied by mistake");
    fix.cancel(ref, "Never paid back");
    expect(fix.cancelCheck(rec!).blockers).toEqual([]);
    fix.cancel(rec!, "Mistake");
    expect(balances()).toEqual({
      owes: 10_000,
      depositsHeld: 0,
      creditHeld: 0,
    });
    expect(failed()).toEqual([]);
  });

  it("takes a Deposit it paid back from Credit when it was moved there and not used", () => {
    const q = acceptedQuotation(10_000, "2026-11-02");
    now = day("2026-11-03");
    const [rec] = pay.record(cash(3_000, [{ quotationId: q, amount: 3_000 }]));
    now = day("2026-11-10");
    d.decline(q, "2026-11-10");
    expect(balances()).toEqual({ owes: 0, depositsHeld: 0, creditHeld: 3_000 });
    fix.cancel(rec!, "Wrong Customer");
    expect(balances()).toEqual({ owes: 0, depositsHeld: 0, creditHeld: 0 });
    expect(failed()).toEqual([]);
  });

  it("is refused while an Invoice it paid is written off", () => {
    const inv = invoice(5_000, "2026-11-02");
    const [rec] = pay.record(cash(1_000, [{ invoiceId: inv, amount: 1_000 }]));
    fix.writeOff(inv, "Gone");
    expect(fix.cancelCheck(rec!).blockers).toEqual([
      {
        text: "INV-0001 is written off. Undo the Write-off first.",
        documentId: inv,
      },
    ]);
  });
});

describe("cancelling an applied Receipt", () => {
  it("releases only that application: the Invoice is owed again and the Credit held again", () => {
    pay.record(cash(2_000, [], { toCredit: 2_000 }));
    const inv = invoice(5_000);
    const applied = pay.applyCredit(inv, 2_000);
    expect(fix.cancelCheck(applied).kind).toBe("applied-receipt");
    fix.cancel(applied, "Customer wants it refunded instead");
    expect(d.issued(inv).status).toBe("unpaid");
    expect(balances()).toEqual({
      owes: 5_000,
      depositsHeld: 0,
      creditHeld: 2_000,
    });
    expect(failed()).toEqual([]);
  });
});

describe("cancelling a Refund", () => {
  it("puts the money back in the Credit it was paid back from", () => {
    pay.record(cash(2_000, [], { toCredit: 2_000 }));
    const ref = pay.refund({
      customerId: tendai,
      from: { kind: "credit" },
      amount: 2_000,
      date: todayText(),
      method: "cash",
      otherDescription: "",
      reason: "Job dropped",
    });
    fix.cancel(ref, "Recorded twice");
    expect(pay.refundDoc(ref).cancelled?.reason).toBe("Recorded twice");
    expect(d.list().find((x) => x.id === ref)!.status).toBe("cancelled");
    expect(balances()).toEqual({ owes: 0, depositsHeld: 0, creditHeld: 2_000 });
    expect(failed()).toEqual([]);
  });

  it("puts a Deposit back on its Quotation, or in Credit once the Quotation takes none", () => {
    const q = acceptedQuotation(10_000, "2026-11-02");
    pay.record(cash(3_000, [{ quotationId: q, amount: 3_000 }]));
    const ref = pay.refund({
      customerId: tendai,
      from: { kind: "deposit", quotationId: q },
      amount: 1_000,
      date: todayText(),
      method: "cash",
      otherDescription: "",
      reason: "Less work",
    });
    fix.cancel(ref, "Not paid back after all");
    expect(d.quotation(q).depositHeld).toBe(3_000);
    const ref2 = pay.refund({
      customerId: tendai,
      from: { kind: "deposit", quotationId: q },
      amount: 1_000,
      date: todayText(),
      method: "cash",
      otherDescription: "",
      reason: "Less work",
    });
    d.cancelQuotation(q, "Customer went elsewhere");
    fix.cancel(ref2, "Not paid back after all");
    expect(balances()).toEqual({ owes: 0, depositsHeld: 0, creditHeld: 3_000 });
    expect(failed()).toEqual([]);
  });
});

describe("a Write-off", () => {
  it("closes what is owed with a reason, and can be undone", () => {
    const inv = invoice(10_000, "2026-11-02");
    pay.record(cash(4_000, [{ invoiceId: inv, amount: 4_000 }]));
    expect(problems(() => fix.writeOff(inv, " ")).reason).toBe(
      "Say why it will never be paid.",
    );
    expect(fix.writeOffAmount(inv)).toBe(6_000);
    const wo = fix.writeOff(inv, "Customer left the country");
    expect(d.issued(inv).status).toBe("closed");
    expect(d.issued(inv).writtenOff).toBe(6_000);
    expect(pay.owing(tendai)).toEqual([]);
    expect(
      readJournal(db)
        .at(-1)!
        .lines.map((l) => [l.account, l.side, l.amount]),
    ).toEqual([
      ["5000", "debit", 6_000],
      ["1100", "credit", 6_000],
    ]);
    expect(balances().owes).toBe(0);
    expect(failed()).toEqual([]);
    expect(problems(() => fix.writeOff(inv, "Again")).reason).toBe(
      "Nothing is owed on INV-0001.",
    );
    now = day("2026-12-01");
    fix.undoWriteOff(wo);
    expect(d.issued(inv).status).toBe("overdue");
    expect(fix.writeOffs(inv)[0]).toMatchObject({
      undoneOn: "2026-12-01",
      undoReason: "Write-off undone",
    });
    expect(balances().owes).toBe(6_000);
    expect(problems(() => fix.undoWriteOff(wo)).writeOff).toBe(
      "This Write-off is already undone.",
    );
    expect(failed()).toEqual([]);
  });

  it("must be undone before later money is applied", () => {
    const inv = invoice(10_000, "2026-11-02");
    const wo = fix.writeOff(inv, "Customer left the country");
    pay.record(cash(1_000, [], { toCredit: 1_000 }));
    expect(
      problems(() =>
        pay.record(cash(1_000, [{ invoiceId: inv, amount: 1_000 }])),
      ).parts,
    ).toBe(
      "INV-0001 is written off. Undo the Write-off first, then record the Payment.",
    );
    expect(problems(() => pay.applyCredit(inv, 1_000)).amount).toBe(
      "This Invoice is written off. Undo the Write-off first, then apply Credit.",
    );
    fix.undoWriteOff(wo);
    pay.record(cash(1_000, [{ invoiceId: inv, amount: 1_000 }]));
    expect(balances().owes).toBe(9_000);
  });

  it("closes an Opening balance item owed too", () => {
    const ob = openingBalances(db, () => now);
    const item = ob.add({
      customerId: tendai,
      kind: "owed",
      oldNumber: "1234",
      oldDate: null,
      amount: 45_000,
      note: "",
      jobId: null,
    });
    fix.writeOff(item, "Business closed");
    expect(ob.item(item)).toMatchObject({ left: 0, status: "closed" });
    expect(balances().owes).toBe(0);
    expect(failed()).toEqual([]);
    ob.cancel(item, "Entered by mistake");
    expect(fix.writeOffs(item)[0]!.undoneOn).toBe(todayText());
    expect(balances().owes).toBe(0);
    expect(failed()).toEqual([]);
  });
});

describe("cancelling a Quotation", () => {
  it("is refused while an Invoice from it stands, then works as before", () => {
    const q = acceptedQuotation(10_000, "2026-11-02");
    const inv = d.invoiceFrom(q);
    d.issue(inv);
    expect(fix.cancelCheck(q).blockers.map((b) => b.text)).toEqual([
      "QUO-0001 has an Invoice from it. Cancel that Invoice first.",
    ]);
    fix.cancel(inv, "Wrong");
    fix.cancel(q, "Customer went elsewhere");
    expect(d.quotation(q).status).toBe("cancelled");
  });
});

describe("the checks on open", () => {
  const rule = (n: number) =>
    runChecks(db).find((r) => r.name.startsWith(`Rule ${n}:`))!;

  it("Rule 2 fails, naming the Customer, when the ledger says they owe what their Invoices do not", () => {
    invoice(5_000);
    const wo = db.insert("journal_entry", {
      accounting_date: todayText(),
      recorded_at: new Date(now).toISOString(),
      time_zone: "Africa/Harare",
      source_kind: "test",
      source_id: "x",
    });
    db.insert("journal_line", {
      journal_entry_id: wo,
      account_code: "5000",
      debit: 100,
    });
    db.insert("journal_line", {
      journal_entry_id: wo,
      account_code: "1100",
      customer_id: tendai,
      credit: 100,
    });
    expect(rule(2)).toMatchObject({
      outcome: "failed",
      problems: [
        `Customer ${tendai}: what they owe in the ledger does not agree with their Invoices and opening balances.`,
      ],
    });
  });
});

describe("the CANCELLED copy", () => {
  it("prints the Invoice as it was, with the date, reason and replacement number", () => {
    const q = acceptedQuotation(10_000, "2026-11-02");
    now = day("2026-11-03");
    pay.record(cash(3_000, [{ quotationId: q, amount: 3_000 }]));
    const inv = d.invoiceFrom(q);
    d.issue(inv);
    expect(d.cancelMark(inv)).toBeNull();
    now = day("2026-11-20");
    const draft = fix.cancelAndReplace(inv, "Wrong date");
    expect(d.printable(inv, { asCancelled: true })).toMatchObject({
      number: "INV-0001",
      depositsApplied: [{ label: "Deposit applied (REC-0002)", amount: 3_000 }],
      cancelled: { date: "2026-11-20", reason: "Wrong date", replacedBy: null },
    });
    expect(d.printable(inv).cancelled).toBeUndefined();
    d.issue(draft);
    expect(d.cancelMark(inv)).toEqual({
      date: "2026-11-20",
      reason: "Wrong date",
      replacedBy: "INV-0002",
    });
  });

  it("is there for a Receipt, a Refund and a Quotation too", () => {
    const [rec] = pay.record(cash(2_000, [], { toCredit: 2_000 }));
    const ref = pay.refund({
      customerId: tendai,
      from: { kind: "credit" },
      amount: 500,
      date: todayText(),
      method: "cash",
      otherDescription: "",
      reason: "Asked",
    });
    fix.cancel(ref, "Typed twice");
    fix.cancel(rec!, "Wrong Customer");
    expect(pay.printable(rec!, { asCancelled: true }).cancelled).toEqual({
      date: todayText(),
      reason: "Wrong Customer",
      replacedBy: null,
    });
    expect(pay.refundPrintable(ref, { asCancelled: true }).cancelled).toEqual({
      date: todayText(),
      reason: "Typed twice",
      replacedBy: null,
    });
    const q = acceptedQuotation(1_000);
    fix.cancel(q, "Sent by mistake");
    expect(d.cancelMark(q)).toEqual({
      date: todayText(),
      reason: "Sent by mistake",
      replacedBy: null,
    });
  });
});
