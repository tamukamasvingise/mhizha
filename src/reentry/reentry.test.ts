import { beforeEach, describe, expect, it } from "vitest";
import type { Db } from "../db";
import { documents, type Documents } from "../documents";
import { customerOwes, readJournal } from "../ledger";
import { noAddress, people, untagged, type People } from "../people";
import { invoiceHtml } from "../pdf/invoice";
import { receiptHtml, refundHtml } from "../pdf/receipt";
import { payments, type PaymentInput, type Payments } from "../payments";
import { review, type Review, type ReviewItem } from "../review";
import { emptyBusiness, saveBusinessDetails, startNew } from "../setup/store";
import { formatNumber, numbers, type DocumentType } from "../numbers";
import { freshDb, signedUser } from "../testing";
import { DETAILS_LOST, reentry, type Reentry } from ".";

// Entering records again after a Restore (spec section 11): every number
// issued after the Backup is entered again on the day it was first issued,
// or marked Lost with a reason. No number is ever reused.

const day = (d: string) => Date.parse(`${d}T12:00:00Z`);
let now = day("2026-10-01");
let db: Db;
let p: People;
let d: Documents;
let pay: Payments;
let r: Review;
let re: Reentry;
let tendai: string;
let kitchen: string;

const on = (date: string) => {
  now = day(date);
};
const noAssets = { logo: null, signature: null, fonts: null };

/** What a Restore records: the Backup of 26 Nov, restored on 3 Dec, and the numbers the User said were issued in between. */
function restored(missing: Partial<Record<DocumentType, [number, number]>>) {
  on("2026-12-03");
  const at = new Date(now).toISOString();
  const id = db.insert("restore", {
    restored_at: at,
    restore_date: "2026-12-03",
    backup_made_at: "2026-11-26T12:30:00.000Z",
    backup_date: "2026-11-26",
    backup_app_version: "1.0.0",
    backup_db_version: db.version,
  });
  for (const c of numbers(db).counters()) {
    const run = missing[c.type];
    if (!run) continue;
    numbers(db).skipTo(c.type, run[1], at);
    db.insert("restore_missing", {
      restore_id: id,
      type: c.type,
      prefix: c.prefix,
      first_number: run[0],
      last_number: run[1],
    });
  }
}

function invoice(cents: number, date: string): string {
  on(date);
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

const labour = (cents: number) => [
  {
    priceListItemId: null,
    description: "Labour",
    unit: "",
    quantity: 1_000,
    unitPrice: cents,
  },
];

/** Enter again: a Draft under the number, for Tendai's kitchen, first issued on `date`. */
function enterAgain(
  type: "INV" | "QUO",
  number: number,
  cents: number,
  date: string | null,
): string {
  const id = d.newReentry(type, number, tendai);
  d.setJob(id, kitchen);
  d.setLines(id, labour(cents));
  if (date) d.setReentryDate(id, date);
  return id;
}

const paid = (
  amount: number,
  parts: PaymentInput["parts"],
  more: Partial<PaymentInput> = {},
): PaymentInput => ({
  customerId: tendai,
  amount,
  dateReceived: "2026-11-29",
  method: "cash",
  otherDescription: "",
  parts,
  separate: false,
  ...more,
});

const restoreItems = (): ReviewItem[] =>
  (r.current()?.items ?? []).filter((x) => x.key.startsWith("restore:"));
const numberNotes = (item: ReviewItem) =>
  item.numbers!.map(
    (n) =>
      `${n.label}: ${n.note} [${n.actions.map((a) => a.label).join(", ")}]`,
  );
const counters = () =>
  numbers(db)
    .counters()
    .map((c) => formatNumber(c.prefix, c.next));
const problemsOf = (f: () => unknown): Record<string, string> => {
  try {
    f();
  } catch (e) {
    return (e as { problems: Record<string, string> }).problems;
  }
  throw new Error("nothing was refused");
};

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
  p = people(db, () => new Date(now).toISOString().slice(0, 10));
  tendai = p.addCustomer({
    kind: "person",
    name: "Tendai Moyo",
    phones: [untagged("077 123 4567")],
    whatsapp: "",
    email: "",
    address: noAddress,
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
  r = review(db, () => now);
  re = reentry(db, () => now);
  invoice(10_000, "2026-10-05");
  invoice(20_000, "2026-11-20");
});

describe("the Review items after a Restore", () => {
  it("lists the missing numbers of each type, Invoices first, then Receipts", () => {
    restored({ QUO: [1, 1], INV: [3, 5], REC: [1, 1] });
    expect(restoreItems().map((x) => x.sentence)).toEqual([
      "INV-0003 to INV-0005 were issued after your last Backup.",
      "REC-0001 was issued after your last Backup.",
      "QUO-0001 was issued after your last Backup.",
    ]);
    expect(numberNotes(restoreItems()[0]!)).toEqual([
      "INV-0003: Not entered yet [Enter again, Mark as lost]",
      "INV-0004: Not entered yet [Enter again, Mark as lost]",
      "INV-0005: Not entered yet [Enter again, Mark as lost]",
    ]);
  });

  it("show on Home and in the Review even before an Accounting period has ended", () => {
    restored({ INV: [3, 3] });
    db.run("UPDATE setup SET start_date = '2026-12-01'");
    expect(r.current()?.items.map((x) => x.key)).toEqual(["restore:INV"]);
    expect(r.sweep()).toEqual({
      title: "Numbers issued after your last Backup: 1 item",
      periodName: "",
      count: 1,
    });
  });

  it("stay open until every number is entered again or marked Lost", () => {
    restored({ INV: [3, 4] });
    d.issue(enterAgain("INV", 3, 5_000, "2026-11-28"));
    expect(numberNotes(restoreItems()[0]!)).toEqual([
      "INV-0003: Entered again [Open]",
      "INV-0004: Not entered yet [Enter again, Mark as lost]",
    ]);
    re.markLost("INV", 4, "No copy survives");
    expect(restoreItems()).toEqual([]);
  });

  it("offer Finish for a number whose Draft is started", () => {
    restored({ INV: [3, 3] });
    const draft = enterAgain("INV", 3, 5_000, null);
    expect(numberNotes(restoreItems()[0]!)).toEqual([
      "INV-0003: Draft started [Finish]",
    ]);
    expect(restoreItems()[0]!.numbers![0]!.actions[0]).toMatchObject({
      kind: "enter-again",
      draftId: draft,
    });
  });

  it("come first in the Review, before the questions about the period", () => {
    restored({ INV: [3, 3] });
    const items = r.current()!.items;
    expect(items[0]!.key).toBe("restore:INV");
    expect(items.length).toBeGreaterThan(1);
    expect(r.sweep()!.count).toBe(items.length);
  });
});

describe("Enter again an Invoice", () => {
  beforeEach(() => restored({ INV: [3, 5] }));

  it("issues under its own number on the day it was first issued, and numbering goes on where it was", () => {
    const id = enterAgain("INV", 4, 7_500, "2026-11-28");
    expect(d.numberFor(id)).toBe("INV-0004");
    expect(d.issue(id)).toBe("INV-0004");
    const inv = d.issued(id);
    expect([inv.number, inv.issueDate, inv.dueDate, inv.reenteredOn]).toEqual([
      "INV-0004",
      "2026-11-28",
      "2026-12-05",
      "2026-12-03",
    ]);
    expect(counters()).toEqual([
      "QUO-0001",
      "INV-0006",
      "REC-0001",
      "REF-0001",
    ]);
    expect(customerOwes(db, tendai)).toBe(37_500);
    expect(
      readJournal(db).find((e) => e.source.id === id)?.accountingDate,
    ).toBe("2026-11-28");
  });

  it("says on its PDF when it was entered again", () => {
    const id = enterAgain("INV", 3, 7_500, "2026-11-28");
    d.issue(id);
    expect(d.printable(id).reentered).toBe("2026-12-03");
    expect(invoiceHtml(d.printable(id), noAssets).html).toContain(
      "Re-entered on 3 Dec 2026 after a restore.",
    );
  });

  it("needs the day it was first issued, between the Backup and the Restore", () => {
    const id = enterAgain("INV", 3, 7_500, null);
    expect(problemsOf(() => d.issue(id)).issueDate).toBe(
      "Enter the day INV-0003 was first issued, between 26 Nov 2026 (your last Backup) and 3 Dec 2026 (the Restore).",
    );
    expect(problemsOf(() => d.setReentryDate(id, "2026-11-25")).issueDate).toBe(
      "INV-0003 was issued between 26 Nov 2026 (your last Backup) and 3 Dec 2026 (the Restore). Pick a day in that time.",
    );
    expect(
      problemsOf(() => d.setReentryDate(id, "2026-12-04")).issueDate,
    ).toMatch(/Pick a day in that time/);
  });

  it("takes a due date from its first issue date on", () => {
    const id = enterAgain("INV", 3, 7_500, "2026-11-28");
    d.setDetails(id, { dueDate: "2026-11-27", orderNo: "" });
    expect(problemsOf(() => d.issue(id)).dueDate).toBe(
      "The due date is before the issue date, 28 Nov 2026. Pick that day or a later one.",
    );
    d.setDetails(id, { dueDate: "2026-11-30", orderNo: "" });
    d.issue(id);
    expect(d.issued(id).dueDate).toBe("2026-11-30");
  });

  it("refuses a number not issued after the Backup, or entered already", () => {
    expect(problemsOf(() => d.newReentry("INV", 2, tendai)).number).toBe(
      "That number was not issued after your last Backup.",
    );
    d.issue(enterAgain("INV", 3, 7_500, "2026-11-28"));
    expect(problemsOf(() => d.newReentry("INV", 3, tendai)).number).toBe(
      "INV-0003 is entered already.",
    );
  });

  it("can be entered as one line when the details are lost, with the real total", () => {
    const id = d.newReentry("INV", 3, tendai);
    d.setJob(id, kitchen);
    d.detailsLost(id, 12_345);
    expect(
      d.draft(id).lines.map((l) => [l.description, l.quantity, l.unitPrice]),
    ).toEqual([[DETAILS_LOST, 1_000, 12_345]]);
    expect(DETAILS_LOST).toBe("Details lost after a Restore");
    d.setReentryDate(id, "2026-11-27");
    d.issue(id);
    expect(d.issued(id).total).toBe(12_345);
  });

  it("a normal new Invoice still takes the next number", () => {
    expect(d.numberFor(d.newInvoice(tendai))).toBe("INV-0006");
  });
});

describe("Enter again a Quotation", () => {
  it("is valid for 30 days from the day it was first issued", () => {
    restored({ QUO: [1, 1] });
    const id = enterAgain("QUO", 1, 9_000, "2026-11-27");
    expect(d.issue(id)).toBe("QUO-0001");
    expect([d.quotation(id).issueDate, d.quotation(id).validUntil]).toEqual([
      "2026-11-27",
      "2026-12-27",
    ]);
    expect(counters()[0]).toBe("QUO-0002");
  });
});

describe("Enter again a Receipt", () => {
  beforeEach(() => restored({ INV: [3, 3], REC: [1, 2] }));

  it("records the Payment under its own number and date, applied to its Invoices as usual", () => {
    const inv = enterAgain("INV", 3, 5_000, "2026-11-27");
    d.issue(inv);
    const input = paid(5_000, [{ invoiceId: inv, amount: 5_000 }], {
      reentry: { number: 2, issueDate: "2026-11-29" },
    });
    expect(pay.check(input).receipts).toEqual(["REC-0002"]);
    const [id] = pay.record(input);
    const rec = pay.receipt(id!);
    expect([
      rec.number,
      rec.issueDate,
      rec.dateReceived,
      rec.reenteredOn,
    ]).toEqual(["REC-0002", "2026-11-29", "2026-11-29", "2026-12-03"]);
    expect(d.issued(inv).status).toBe("paid");
    expect(counters()[2]).toBe("REC-0003");
    expect(receiptHtml(pay.printable(id!), noAssets).html).toContain(
      "Re-entered on 3 Dec 2026 after a restore.",
    );
  });

  it("needs its day between the Backup and the Restore, and the money received by then", () => {
    expect(
      pay.check(
        paid(5_000, [], {
          toCredit: 5_000,
          reentry: { number: 1, issueDate: "2026-11-20" },
        }),
      ).problems.issueDate,
    ).toMatch(/Pick a day in that time/);
    expect(
      pay.check(
        paid(5_000, [], {
          toCredit: 5_000,
          dateReceived: "2026-11-30",
          reentry: { number: 1, issueDate: "2026-11-29" },
        }),
      ).problems.dateReceived,
    ).toBe(
      "The money was received after REC-0001 was issued, 29 Nov 2026. Pick that day or an earlier one.",
    );
    expect(
      pay.check(
        paid(5_000, [], {
          toCredit: 5_000,
          reentry: { number: 7, issueDate: "2026-11-29" },
        }),
      ).problems.number,
    ).toBe("That number was not issued after your last Backup.");
  });
});

describe("Enter again a Refund", () => {
  it("pays back under its own number and date", () => {
    restored({ REC: [1, 1], REF: [1, 1] });
    pay.record(
      paid(5_000, [], {
        toCredit: 5_000,
        reentry: { number: 1, issueDate: "2026-11-29" },
      }),
    );
    const input = {
      customerId: tendai,
      from: { kind: "credit" as const },
      amount: 2_000,
      date: "2026-11-30",
      method: "cash" as const,
      otherDescription: "",
      reason: "Not needed",
      reentry: { number: 1, issueDate: "2026-11-30" },
    };
    expect(pay.checkRefund(input).number).toBe("REF-0001");
    const id = pay.refund(input);
    const ref = pay.refundDoc(id);
    expect([ref.number, ref.issueDate, ref.reenteredOn]).toEqual([
      "REF-0001",
      "2026-11-30",
      "2026-12-03",
    ]);
    expect(pay.creditHeld(tendai)).toBe(3_000);
    expect(counters()[3]).toBe("REF-0002");
    expect(refundHtml(pay.refundPrintable(id), noAssets).html).toContain(
      "Re-entered on 3 Dec 2026 after a restore.",
    );
    expect(
      problemsOf(() => pay.refund({ ...input, date: "2026-12-01" })).number,
    ).toBe("REF-0001 is entered already.");
  });
});

describe("Mark as lost", () => {
  beforeEach(() => restored({ INV: [3, 4] }));

  it("needs a reason, carries no money and keeps the number used", () => {
    expect(problemsOf(() => re.markLost("INV", 3, " ")).reason).toBe(
      "Say why INV-0003 can not be entered again.",
    );
    const before = readJournal(db).length;
    re.markLost("INV", 3, "No copy survives");
    expect(readJournal(db).length).toBe(before);
    expect(re.lost()).toEqual([
      {
        type: "INV",
        number: 3,
        printed: "INV-0003",
        reason: "No copy survives",
        lostOn: "2026-12-03",
      },
    ]);
    expect(problemsOf(() => d.newReentry("INV", 3, tendai)).number).toBe(
      "INV-0003 is marked Lost. Undo that first, then enter it again.",
    );
    expect(counters()[1]).toBe("INV-0005");
  });

  it("shows in the Documents list like a Cancelled number, carrying no money", () => {
    on("2026-12-04");
    re.markLost("INV", 3, "No copy survives");
    const items = d.list({ withLost: true });
    expect(items[0]).toMatchObject({
      id: "lost:INV:3",
      type: "INV",
      draft: false,
      title: "INV-0003",
      customerName: "",
      jobTitle: "Lost: No copy survives",
      date: "2026-12-04",
      total: 0,
      status: "lost",
    });
    expect(
      d.list({ filter: "invoices", withLost: true }).map((x) => x.title),
    ).toEqual(["INV-0003", "INV-0002", "INV-0001"]);
    expect(d.list({ filter: "receipts", withLost: true })).toEqual([]);
    expect(d.list().map((x) => x.title)).toEqual(["INV-0002", "INV-0001"]);
    re.undoLost("INV", 3);
    expect(d.list({ withLost: true }).map((x) => x.title)).toEqual([
      "INV-0002",
      "INV-0001",
    ]);
  });

  it("shows as Lost in the Review item until the item closes", () => {
    re.markLost("INV", 3, "No copy survives");
    expect(numberNotes(restoreItems()[0]!)[0]).toBe(
      "INV-0003: Lost: No copy survives [Enter again]",
    );
  });

  it("can be undone into Enter again when a copy turns up", () => {
    re.markLost("INV", 3, "No copy survives");
    re.undoLost("INV", 3);
    expect(re.lost()).toEqual([]);
    expect(d.issue(enterAgain("INV", 3, 5_000, "2026-11-28"))).toBe("INV-0003");
  });

  it("refuses a number already entered again, or one not issued after the Backup", () => {
    d.issue(enterAgain("INV", 3, 5_000, "2026-11-28"));
    expect(problemsOf(() => re.markLost("INV", 3, "x")).number).toBe(
      "INV-0003 is entered already.",
    );
    expect(problemsOf(() => re.markLost("INV", 9, "x")).number).toBe(
      "That number was not issued after your last Backup.",
    );
  });

  it("refuses a number whose Draft is started, until the Draft is deleted", () => {
    const draft = enterAgain("INV", 3, 5_000, null);
    expect(problemsOf(() => re.markLost("INV", 3, "x")).number).toBe(
      "A Draft for INV-0003 is started. Delete it first.",
    );
    d.deleteDraft(draft);
    re.markLost("INV", 3, "x");
  });

  it("can never be changed or deleted, only undone once", () => {
    re.markLost("INV", 3, "No copy survives");
    expect(() => db.run("UPDATE lost_number SET reason = 'x'")).toThrow();
    expect(() => db.run("DELETE FROM lost_number")).toThrow();
    re.undoLost("INV", 3);
    expect(() =>
      db.run("UPDATE lost_number SET undone_on = '2026-12-05'"),
    ).toThrow();
  });
});

describe("Enter again an Invoice that applied a Deposit or Credit", () => {
  const receiptOf = (inv: string, label: "Deposit" | "Credit") => {
    const applied = (d.printable(inv).depositsApplied ?? []).find((x) =>
      x.label.startsWith(label),
    )!;
    const number = /\((REC-\d+)\)/.exec(applied.label)![1]!;
    const id = String(
      db.get("SELECT id FROM document WHERE printed_number = ?", [number])!.id,
    );
    return {
      number,
      rec: pay.receipt(id),
      entry: readJournal(db).find(
        (e) => e.source.kind === "receipt" && e.source.id === id,
      )!,
    };
  };

  it('issues its "Deposit applied" Receipt under that Receipt\'s own number and date', () => {
    on("2026-11-21");
    const q = d.newQuotation(tendai);
    d.setJob(q, kitchen);
    d.setLines(q, labour(10_000));
    d.issue(q);
    d.accept(q, "2026-11-21");
    on("2026-11-22");
    pay.record(
      paid(4_000, [{ quotationId: q, amount: 4_000 }], {
        dateReceived: "2026-11-22",
      }),
    );
    restored({ INV: [3, 3], REC: [2, 2] });
    const id = d.newReentry("INV", 3, tendai);
    expect(d.acceptedQuotations(tendai)).toEqual([
      {
        id: q,
        number: "QUO-0001",
        jobTitle: "Kitchen rewiring",
        depositHeld: 4_000,
      },
    ]);
    d.setQuotation(id, q);
    expect(d.fromQuotation(id)).toMatchObject({
      number: "QUO-0001",
      depositHeld: 4_000,
    });
    expect(d.draft(id).jobId).toBe(kitchen);
    d.setReentryDate(id, "2026-11-28");
    expect(problemsOf(() => d.issue(id)).depositReceipt).toBe(
      'Enter the number of its "Deposit applied" Receipt, as printed on the Customer\'s copy of INV-0003.',
    );
    expect(
      problemsOf(() => d.issue(id, { depositReceipt: 1 })).depositReceipt,
    ).toBe("That number was not issued after your last Backup.");
    expect(d.issue(id, { depositReceipt: 2 })).toBe("INV-0003");
    const { number, rec, entry } = receiptOf(id, "Deposit");
    expect([
      number,
      rec.issueDate,
      rec.reenteredOn,
      entry.accountingDate,
    ]).toEqual(["REC-0002", "2026-11-28", "2026-12-03", "2026-11-28"]);
    expect(counters()[2]).toBe("REC-0003");
    expect(restoreItems()).toEqual([]);
  });

  it('issues its "Credit applied" Receipt under its own number, posted on the day first issued', () => {
    on("2026-11-22");
    pay.record(
      paid(3_000, [], { toCredit: 3_000, dateReceived: "2026-11-22" }),
    );
    restored({ INV: [3, 3], REC: [2, 3] });
    const id = enterAgain("INV", 3, 5_000, "2026-11-28");
    expect(
      problemsOf(() => d.issue(id, { credit: 3_000 })).creditReceipt,
    ).toMatch(/"Credit applied" Receipt/);
    expect(
      problemsOf(() => d.issue(id, { credit: 3_000, creditReceipt: 9 }))
        .creditReceipt,
    ).toBe("That number was not issued after your last Backup.");
    d.issue(id, { credit: 3_000, creditReceipt: 3 });
    const { number, rec, entry } = receiptOf(id, "Credit");
    expect([
      number,
      rec.issueDate,
      rec.reenteredOn,
      entry.accountingDate,
    ]).toEqual(["REC-0003", "2026-11-28", "2026-12-03", "2026-11-28"]);
    expect(counters()[2]).toBe("REC-0004");
    expect(customerOwes(db, tendai)).toBe(30_000 + 2_000);
  });

  it("refuses a Quotation of another Customer, or a Draft not entered again", () => {
    on("2026-11-21");
    const q = d.newQuotation(tendai);
    d.setJob(q, kitchen);
    d.setLines(q, labour(10_000));
    d.issue(q);
    d.accept(q, "2026-11-21");
    restored({ INV: [3, 3] });
    expect(() => d.setQuotation(d.newInvoice(tendai), q)).toThrow();
  });
});

describe('Enter again a "Credit applied" Receipt issued on its own', () => {
  beforeEach(() => {
    on("2026-11-22");
    pay.record(
      paid(3_000, [], { toCredit: 3_000, dateReceived: "2026-11-22" }),
    );
    restored({ REC: [2, 2] });
  });
  const invoiceOf = () =>
    String(
      db.get("SELECT id FROM document WHERE printed_number = 'INV-0002'")!.id,
    );

  it("applies the Credit under its own number, posted on the day it was first issued, and the counter stays", () => {
    const id = pay.applyCredit(invoiceOf(), 2_500, {
      reentry: { number: 2, issueDate: "2026-11-28" },
    });
    const rec = pay.receipt(id);
    expect([rec.number, rec.issueDate, rec.reenteredOn, rec.amount]).toEqual([
      "REC-0002",
      "2026-11-28",
      "2026-12-03",
      2_500,
    ]);
    expect(
      readJournal(db).find(
        (e) => e.source.kind === "receipt" && e.source.id === id,
      )!.accountingDate,
    ).toBe("2026-11-28");
    expect(pay.printable(id).applied!.title).toBe("Credit applied");
    expect(counters()[2]).toBe("REC-0003");
    expect(pay.creditHeld(tendai)).toBe(500);
    expect(restoreItems()).toEqual([]);
    expect(receiptHtml(pay.printable(id), noAssets).html).toContain(
      "Re-entered on 3 Dec 2026 after a restore.",
    );
  });

  it("needs a number issued after the Backup, a day between the Backup and the Restore, and its Invoice issued by then", () => {
    expect(
      problemsOf(() =>
        pay.applyCredit(invoiceOf(), 1_000, {
          reentry: { number: 1, issueDate: "2026-11-28" },
        }),
      ).number,
    ).toBe("That number was not issued after your last Backup.");
    expect(
      problemsOf(() =>
        pay.applyCredit(invoiceOf(), 1_000, {
          reentry: { number: 2, issueDate: "2026-12-04" },
        }),
      ).issueDate,
    ).toMatch(/Pick a day in that time/);
    on("2026-11-27");
    const late = invoice(1_000, "2026-11-27");
    on("2026-12-03");
    expect(
      problemsOf(() =>
        pay.applyCredit(late, 1_000, {
          reentry: { number: 2, issueDate: "2026-11-26" },
        }),
      ).issueDate,
    ).toBe(
      "INV-0003 was issued on 27 Nov 2026, after that day. Pick that day or a later one.",
    );
    pay.applyCredit(invoiceOf(), 1_000, {
      reentry: { number: 2, issueDate: "2026-11-28" },
    });
    expect(
      problemsOf(() =>
        pay.applyCredit(invoiceOf(), 1_000, {
          reentry: { number: 2, issueDate: "2026-11-28" },
        }),
      ).number,
    ).toBe("REC-0002 is entered already.");
  });
});
