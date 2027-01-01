import { beforeEach, describe, expect, it } from "vitest";
import {
  ACCOUNT,
  ACCOUNTS,
  LedgerError,
  accountBalance,
  postings,
  type AccountCode,
} from "../core";
import { ACCOUNTS_AT_STEP_7 } from "../db/steps";
import { openDatabase, steps, type Db } from "../db";
import { nodePlatform } from "../db/node";
import { countingBytes, freshDb } from "../testing";
import {
  balanceOf,
  customerHeld,
  customerOwes,
  lastRecordedAt,
  postEntry,
  readJournal,
  reverseEntry,
  totalOwed,
} from ".";

let db: Db;
let a: string;
let b: string;
beforeEach(() => {
  db = freshDb();
  a = db.insert("customer", { kind: "person", name: "Tendai Moyo" });
  b = db.insert("customer", { kind: "person", name: "Chipo Ndlovu" });
});

const entry = (
  customerId: string,
  total: number,
  at = "2026-11-27T10:00:00.000Z",
) => ({
  accountingDate: at.slice(0, 10),
  recordedAt: at,
  source: { kind: "invoice", id: "doc" },
  lines: postings.invoiceIssued({ customerId, total }),
});

describe("the ledger in the records", () => {
  it("keeps the accounts the core knows, with the same codes", () => {
    expect(ACCOUNTS_AT_STEP_7).toEqual(ACCOUNTS);
    expect(
      db.all("SELECT code FROM account ORDER BY code").map((r) => r.code),
    ).toEqual(Object.keys(ACCOUNTS).sort());
  });

  it("saves a posted entry and reads it back", () => {
    const id = postEntry(db, entry(a, 12_500));
    const journal = readJournal(db);
    expect(journal).toHaveLength(1);
    expect(journal[0]).toMatchObject({
      id,
      accountingDate: "2026-11-27",
      source: { kind: "invoice", id: "doc" },
    });
    expect(journal[0]!.lines).toEqual(
      postings.invoiceIssued({ customerId: a, total: 12_500 }),
    );
  });

  it("works out what each Customer owes and what all Customers owe", () => {
    postEntry(db, entry(a, 12_500));
    postEntry(db, entry(a, 500));
    postEntry(db, entry(b, 1_000));
    expect(customerOwes(db, a)).toBe(13_000);
    expect(customerOwes(db, b)).toBe(1_000);
    expect(totalOwed(db)).toBe(14_000);
  });

  it("refuses an unbalanced entry and saves nothing of it", () => {
    const bad = {
      ...entry(a, 100),
      lines: [
        {
          account: "1100" as const,
          side: "debit" as const,
          amount: 100,
          customerId: a,
        },
      ],
    };
    expect(() => postEntry(db, bad)).toThrow(LedgerError);
    expect(readJournal(db)).toEqual([]);
    expect(db.get("SELECT count(*) AS n FROM journal_line")?.n).toBe(0);
  });

  it("knows the time of the last recorded entry", () => {
    expect(lastRecordedAt(db)).toBeNull();
    postEntry(db, entry(a, 100, "2026-11-27T10:00:00.000Z"));
    postEntry(db, entry(a, 100, "2026-11-26T10:00:00.000Z"));
    expect(lastRecordedAt(db)).toBe("2026-11-27T10:00:00.000Z");
  });

  it("never changes or deletes an entry", () => {
    const id = postEntry(db, entry(a, 100));
    expect(() =>
      db.run("DELETE FROM journal_entry WHERE id = ?", [id]),
    ).toThrow();
    expect(() =>
      db.run(
        "UPDATE journal_line SET debit = 5 WHERE journal_entry_id = ? AND debit > 0",
        [id],
      ),
    ).toThrow();
  });

  it("puts an entry right by its exact reverse, dated the day of the correction, with a reason", () => {
    const id = postEntry(db, entry(a, 12_500, "2026-11-01T10:00:00.000Z"));
    const back = reverseEntry(db, id, {
      accountingDate: "2026-11-27",
      recordedAt: "2026-11-27T10:00:00.000Z",
      reason: "Wrong amount",
    });
    expect(customerOwes(db, a)).toBe(0);
    expect(readJournal(db).at(-1)).toMatchObject({
      id: back,
      reverses: id,
      accountingDate: "2026-11-27",
      source: { kind: "invoice", id: "doc" },
    });
    expect(
      db.get("SELECT reason FROM journal_entry WHERE id = ?", [back])?.reason,
    ).toBe("Wrong amount");
    expect(() =>
      reverseEntry(db, id, {
        accountingDate: "2026-11-27",
        recordedAt: "2026-11-27T10:00:00.000Z",
        reason: "Again",
      }),
    ).toThrow(LedgerError);
  });
});

describe("the running figures", () => {
  const at = (day: number) =>
    `2026-11-${String(1 + (day % 28)).padStart(2, "0")}T10:00:00.000Z`;
  const save = (
    lines: ReturnType<typeof postings.invoiceIssued>,
    day: number,
  ) =>
    postEntry(db, {
      accountingDate: at(day).slice(0, 10),
      recordedAt: at(day),
      source: { kind: "test", id: String(day) },
      lines,
    });

  /** Every figure there is, from the running figures and from a full re-read of the journal. */
  const figures = () => {
    const journal = readJournal(db);
    const out: {
      account: string;
      customer: string | null;
      running: number;
      reread: number;
    }[] = [];
    for (const account of Object.keys(ACCOUNTS) as AccountCode[]) {
      out.push({
        account,
        customer: null,
        running: balanceOf(db, account),
        reread: accountBalance(journal, account),
      });
      if (!ACCOUNTS[account].perCustomer) continue;
      for (const customerId of [a, b]) {
        out.push({
          account,
          customer: customerId,
          running: balanceOf(db, account, { customerId }),
          reread: accountBalance(journal, account, { customerId }),
        });
      }
    }
    return out;
  };

  it("match a full re-read of the journal after many entries", () => {
    const posted: string[] = [];
    for (let i = 0; i < 120; i++) {
      const c = i % 3 === 0 ? b : a;
      const total = 1_000 + i * 37;
      posted.push(save(postings.invoiceIssued({ customerId: c, total }), i));
      posted.push(
        save(
          postings.payment({
            customerId: c,
            method: i % 2 ? "cash" : "ecocash",
            toInvoices: 600,
            toDeposits: i % 4 ? 0 : 250,
            toCredit: i % 5 ? 0 : 100,
          }),
          i,
        ),
      );
      if (i % 4 === 0)
        save(
          postings.applied({ customerId: c, from: "deposit", amount: 250 }),
          i,
        );
      if (i % 7 === 0 && i % 4 !== 0)
        reverseEntry(db, posted.at(-1)!, {
          accountingDate: at(i).slice(0, 10),
          recordedAt: at(i),
          reason: "Wrong amount",
        });
      if (i % 11 === 0)
        save(postings.writeOff({ customerId: c, amount: 50 }), i);
    }
    const all = figures();
    expect(all.some((f) => f.reread !== 0)).toBe(true);
    for (const f of all)
      expect(f, `${f.account} ${f.customer}`).toMatchObject({
        running: f.reread,
      });
    expect(customerOwes(db, a)).toBe(
      accountBalance(readJournal(db), ACCOUNT.customersOwe, { customerId: a }),
    );
    expect(customerHeld(db, b)).toEqual({
      deposits: accountBalance(readJournal(db), ACCOUNT.depositsHeld, {
        customerId: b,
      }),
      credit: accountBalance(readJournal(db), ACCOUNT.creditHeld, {
        customerId: b,
      }),
    });
    expect(totalOwed(db)).toBe(
      accountBalance(readJournal(db), ACCOUNT.customersOwe),
    );
  });

  it("still refuses an entry that takes a balance below nothing, and saves nothing of it", () => {
    save(postings.invoiceIssued({ customerId: a, total: 1_000 }), 1);
    const before = figures();
    expect(() =>
      save(
        postings.payment({ customerId: a, method: "cash", toInvoices: 1_001 }),
        2,
      ),
    ).toThrow(LedgerError);
    expect(() =>
      save(postings.applied({ customerId: a, from: "credit", amount: 1 }), 2),
    ).toThrow(LedgerError);
    expect(figures()).toEqual(before);
    expect(readJournal(db)).toHaveLength(1);
  });

  it("are left unchanged by a save that fails after its entry was posted", () => {
    save(postings.invoiceIssued({ customerId: a, total: 1_000 }), 1);
    const before = figures();
    expect(() =>
      db.transaction(() => {
        save(
          postings.payment({ customerId: a, method: "cash", toInvoices: 400 }),
          2,
        );
        throw new Error("the phone is full");
      }),
    ).toThrow("the phone is full");
    expect(figures()).toEqual(before);
    expect(customerOwes(db, a)).toBe(1_000);
  });

  it("are left unchanged by a refused reverse", () => {
    const inv = save(
      postings.invoiceIssued({ customerId: a, total: 1_000 }),
      1,
    );
    save(
      postings.payment({ customerId: a, method: "cash", toInvoices: 1_000 }),
      2,
    );
    const before = figures();
    // The Invoice's money is used by the Payment: reversing it would take what is owed below nothing.
    expect(() =>
      reverseEntry(db, inv, {
        accountingDate: "2026-11-03",
        recordedAt: at(3),
        reason: "Wrong",
      }),
    ).toThrow(LedgerError);
    expect(figures()).toEqual(before);
  });
});

describe("the running figures of records made before them", () => {
  it("are worked out from the journal when the records are upgraded", () => {
    const platform = nodePlatform();
    const open = (upTo: number) => {
      const opened = openDatabase({
        platform,
        steps: steps.filter((s) => s.to <= upTo),
        appVersion: "1.0.0",
        random: countingBytes,
        clock: Date.now,
      });
      if (!opened.ok) throw new Error(opened.problem);
      return opened.db;
    };
    const older = open(20);
    const c = older.insert("customer", { kind: "person", name: "Tendai Moyo" });
    const line = (
      entry: string,
      account: string,
      customer: string | null,
      debit: number,
      credit: number,
    ) =>
      older.insert("journal_line", {
        journal_entry_id: entry,
        account_code: account,
        customer_id: customer,
        debit,
        credit,
      });
    const header = () =>
      older.insert("journal_entry", {
        accounting_date: "2026-11-01",
        recorded_at: "2026-11-01T10:00:00.000Z",
        time_zone: "Africa/Harare",
        source_kind: "invoice",
        source_id: "doc",
      });
    const inv = header();
    line(inv, ACCOUNT.customersOwe, c, 10_000, 0);
    line(inv, ACCOUNT.sales, null, 0, 10_000);
    const pay = header();
    line(pay, ACCOUNT.cash, null, 4_000, 0);
    line(pay, ACCOUNT.customersOwe, c, 0, 3_000);
    line(pay, ACCOUNT.creditHeld, c, 0, 1_000);
    older.close();

    const now = open(Infinity);
    expect(customerOwes(now, c)).toBe(7_000);
    expect(customerHeld(now, c)).toEqual({ deposits: 0, credit: 1_000 });
    expect(balanceOf(now, ACCOUNT.sales)).toBe(10_000);
    expect(balanceOf(now, ACCOUNT.cash)).toBe(4_000);
    postEntry(now, entry(c, 500));
    expect(customerOwes(now, c)).toBe(7_500);
  });
});
