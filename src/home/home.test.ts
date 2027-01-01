import { beforeEach, describe, expect, it } from "vitest";
import type { Db } from "../db";
import { documents, type Documents } from "../documents";
import { noAddress, people, untagged, type People } from "../people";
import { payments, type Payments } from "../payments";
import { emptyBusiness, saveBusinessDetails, startNew } from "../setup/store";
import { freshDb, signedUser } from "../testing";
import { recordBackupAnswer } from "../backup";
import { homeView, needsYou } from ".";

// Home's "Needs you" (spec section 3): what to act on, each opening the
// Customer or Document to act on.

const day = (d: string) => Date.parse(`${d}T12:00:00Z`);
let now = day("2026-11-02");
let db: Db;
let p: People;
let d: Documents;
let pay: Payments;
let tendai: string;
let chipo: string;
let kitchen: string;

const todayText = () => new Date(now).toISOString().slice(0, 10);
const items = () => needsYou(db, () => now);

function customer(name: string): string {
  return p.addCustomer({
    kind: "person",
    name,
    phones: [untagged("077 123 4567")],
    whatsapp: "",
    email: "",
    address: { ...noAddress, city: "Harare" },
    taxNumber: "",
    firstSiteName: "Home",
    note: "",
  });
}

function issue(
  type: "INV" | "QUO",
  cents: number,
  more: { due?: string; validUntil?: string } = {},
): string {
  const id = type === "INV" ? d.newInvoice(tendai) : d.newQuotation(tendai);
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
  if (more.due) d.setDetails(id, { dueDate: more.due, orderNo: "" });
  if (more.validUntil)
    d.setTerms(id, {
      validUntil: more.validUntil,
      depositAsked: null,
      leadTime: "",
    });
  d.issue(id);
  return id;
}

beforeEach(() => {
  now = day("2026-11-02");
  db = freshDb(() => now);
  startNew(db, "2026-01-01");
  saveBusinessDetails(
    db,
    { ...emptyBusiness(), name: "Demo Building Services" },
    "2026-01-01",
  );
  signedUser(db);
  p = people(db, () => todayText());
  tendai = customer("Tendai Moyo");
  chipo = customer("Chipo Ndlovu");
  kitchen = p.addJob(tendai, {
    title: "Kitchen rewiring",
    siteId: p.sites(tendai)[0]!.id,
  });
  d = documents(db, () => now);
  pay = payments(db, () => now);
});

describe("Needs you", () => {
  it("is empty when nothing needs doing", () => {
    expect(items()).toEqual([]);
  });

  it("lists follow-ups that are due, oldest first, until done; never an archived Customer", () => {
    p.setFollowUp(tendai, "2026-11-05");
    p.setFollowUp(chipo, "2026-11-03");
    expect(items()).toEqual([]);
    now = day("2026-11-05");
    expect(items()).toMatchObject([
      {
        key: `follow-up-${chipo}`,
        title: "Follow up Chipo Ndlovu",
        detail: "Due 3 Nov 2026",
        opens: { screen: "customer", id: chipo },
        overdue: false,
      },
      {
        key: `follow-up-${tendai}`,
        title: "Follow up Tendai Moyo",
        detail: "Due today",
        opens: { screen: "customer", id: tendai },
        overdue: false,
      },
    ]);
    p.followUpDone(chipo);
    p.archiveCustomer(tendai);
    expect(items()).toEqual([]);
  });

  it("lists Invoices past their due date with money owing, oldest due first, with what is owed", () => {
    const a = issue("INV", 10_000, { due: "2026-11-10" });
    const b = issue("INV", 5_000);
    const paidOff = issue("INV", 2_000);
    pay.record({
      customerId: tendai,
      amount: 4_000,
      dateReceived: todayText(),
      method: "cash",
      otherDescription: "",
      parts: [
        { invoiceId: a, amount: 2_000 },
        { invoiceId: paidOff, amount: 2_000 },
      ],
      separate: false,
    });
    expect(items()).toEqual([]);
    now = day("2026-11-11");
    expect(items()).toMatchObject([
      {
        key: `overdue-${b}`,
        title: "INV-0002 is overdue",
        detail: "Tendai Moyo owes US$50.00. Due 9 Nov 2026",
        opens: { screen: "document", id: b },
        overdue: true,
      },
      {
        key: `overdue-${a}`,
        title: "INV-0001 is overdue",
        detail: "Tendai Moyo owes US$80.00. Due 10 Nov 2026",
        opens: { screen: "document", id: a },
        overdue: true,
      },
    ]);
  });

  it("lists Quotations waiting for an answer, and those that expired with none", () => {
    const waiting = issue("QUO", 10_000, { validUntil: "2026-12-01" });
    const old = issue("QUO", 10_000, { validUntil: "2026-11-05" });
    const yes = issue("QUO", 10_000);
    d.accept(yes, "2026-11-02");
    now = day("2026-11-06");
    expect(items()).toMatchObject([
      {
        key: `quotation-${old}`,
        title: "QUO-0002 has expired",
        detail: "Tendai Moyo, with no answer. Valid until 5 Nov 2026",
        opens: { screen: "document", id: old },
        overdue: false,
      },
      {
        key: `quotation-${waiting}`,
        title: "QUO-0001 is waiting for an answer",
        detail: "Tendai Moyo. Valid until 1 Dec 2026",
        opens: { screen: "document", id: waiting },
        overdue: false,
      },
    ]);
  });

  it("ends with Make a Backup once records changed and the last Backup is more than 7 days old", () => {
    now = day("2026-11-03");
    p.setFollowUp(tendai, "2026-11-30");
    now = day("2026-11-09");
    expect(items()).toEqual([]);
    now = day("2026-11-10");
    expect(items()).toMatchObject([
      {
        key: "backup",
        title: "Make a Backup",
        detail: "Your records changed and you have no Backup yet",
        opens: { screen: "backup" },
        overdue: false,
      },
    ]);
    recordBackupAnswer(db, true, now);
    expect(items()).toEqual([]);
    now = day("2026-11-12");
    p.setFollowUp(tendai, "2026-12-01");
    now = day("2026-11-18");
    expect(items()).toMatchObject([
      {
        key: "backup",
        title: "Make a Backup",
        detail: "Your records changed since your last Backup on 10 Nov 2026",
        opens: { screen: "backup" },
        overdue: false,
      },
    ]);
  });
});

describe("Needs you actions", () => {
  const actions = () => items().map((x) => x.action);

  it("gives each kind of row its one main action", () => {
    now = day("2026-11-03");
    p.setFollowUp(chipo, "2026-11-03");
    const inv = issue("INV", 10_000, { due: "2026-11-04" });
    const waiting = issue("QUO", 10_000, { validUntil: "2026-12-01" });
    const old = issue("QUO", 10_000, { validUntil: "2026-11-04" });
    now = day("2026-11-11");
    expect(actions()).toEqual([
      {
        kind: "follow-up-done",
        label: "Mark follow-up done",
        customerId: chipo,
      },
      {
        kind: "record-payment",
        label: "Record Payment",
        customerId: tendai,
        invoiceId: inv,
      },
      { kind: "revise", label: "Make a Revision", id: old },
      { kind: "share-pdf", label: "Share PDF", id: waiting },
      { kind: "backup", label: "Back up" },
    ]);
    expect(items()[1]!.opens).toEqual({ screen: "document", id: inv });
  });

  it("goes on with a Draft Revision already started, as the Quotation does", () => {
    const old = issue("QUO", 10_000, { validUntil: "2026-11-04" });
    const draft = d.revise(old);
    now = day("2026-11-05");
    expect(actions()).toEqual([
      { kind: "revise", label: "Go on with the Draft Revision", id: old },
    ]);
    expect(d.revise(old)).toBe(draft);
  });
});

describe("Home between visits", () => {
  /** The records, counting every read and save Home makes through them. */
  function counted() {
    const seen = { queries: 0 };
    const wrapped: Db = {
      ...db,
      get: (sql, params) => (seen.queries++, db.get(sql, params)),
      all: (sql, params) => (seen.queries++, db.all(sql, params)),
      run: (sql, params) => (seen.queries++, db.run(sql, params)),
      changeMark: () => db.changeMark(),
      transaction: (fn) => db.transaction(fn),
      insert: (t, v) => db.insert(t, v),
      update: (t, id, v) => db.update(t, id, v),
    };
    return { db: wrapped, seen };
  }
  const visit = (on: Db) => homeView(on, () => now, "1.0.0");

  it("shows what is owed, what needs the User, and whether there is any Document", () => {
    expect(visit(db)).toMatchObject({
      owed: 0,
      needsYou: [],
      anyDocument: false,
      review: null,
      update: null,
    });
    issue("INV", 10_000, { due: "2026-11-10" });
    expect(visit(db)).toMatchObject({
      owed: 10_000,
      needsYou: [],
      anyDocument: true,
    });
  });

  it("reads nothing again when the User comes back to Home and nothing changed", () => {
    issue("INV", 10_000, { due: "2026-11-10" });
    const home = counted();
    const first = visit(home.db);
    expect(home.seen.queries).toBeGreaterThan(0);
    home.seen.queries = 0;
    expect(visit(home.db)).toEqual(first);
    expect(home.seen.queries).toBe(0);
  });

  it("reads again after a change to the records", () => {
    const a = issue("INV", 10_000, { due: "2026-11-10" });
    expect(visit(db).owed).toBe(10_000);
    pay.record({
      customerId: tendai,
      amount: 4_000,
      dateReceived: todayText(),
      method: "cash",
      otherDescription: "",
      parts: [{ invoiceId: a, amount: 4_000 }],
      separate: false,
    });
    expect(visit(db).owed).toBe(6_000);
  });

  it("reads again on a new day, when Invoices fall overdue", () => {
    const a = issue("INV", 10_000, { due: "2026-11-03" });
    expect(visit(db).needsYou).toEqual([]);
    now = day("2026-11-04");
    expect(visit(db).needsYou.map((x) => x.key)).toEqual([`overdue-${a}`]);
  });
});
