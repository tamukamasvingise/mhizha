// The Money tab's figures (spec sections 3 and 6), read from the journal:
// money received, invoiced sales, money owed, and Deposits and Credit held,
// for any date range. Never profit or cash in hand. Applied Receipts move
// money held to an Invoice and never touch a money account, so they never
// count as money received. A Cancel is a reverse dated the day it is made,
// so it counts on that day.
import {
  ACCOUNT,
  ACCOUNTS,
  MONEY_ACCOUNTS,
  type AccountCode,
  type Cents,
} from "../core";
import type { Db } from "../db";
import { salesBeforeStart } from "../opening";
import { addDays, addMonths, dayBefore, monthStart, todayAt } from "../dates";

/** From and to, both counted, as YYYY-MM-DD. */
export type DateRange = { from: string; to: string };

export type MoneyFigures = {
  /** Net money received: Payments, less Refunds, less money taken back by Cancels in the dates. */
  received: Cents;
  /** Payments received in the dates. */
  payments: Cents;
  /** Refunds paid in the dates. */
  refunds: Cents;
  /** Payments less Refunds Cancelled in the dates (they count on the day of the Cancel). */
  cancelled: Cents;
  /** Net money received by money account (Bank transfer and Card share Bank), in the chart's order; accounts with nothing left out. */
  byMethod: { name: string; amount: Cents }[];
  /** Invoices issued in the dates, and Invoices Cancelled in the dates (on the day of the Cancel). */
  sales: { issued: Cents; cancelled: Cents; net: Cents };
  /** What Customers owe, and the Deposits and Credit held for them, at the end of the last day. */
  on: { date: string; owed: Cents; deposits: Cents; credit: Cents };
};

/** The VAT threshold warning's levels (spec section 7). */
export const VAT_REACHED: Cents = 2_000_000;
export const VAT_OVER: Cents = 2_500_000;
export type VatLevel = "reached" | "over";

export type VatThreshold = {
  /** The 12 months counted, both days included. */
  from: string;
  to: string;
  /** Sales in those months: Invoices not Cancelled, each at the earlier of issued or work finished, and the months before the Start date entered. */
  total: Cents;
  /** 'reached' at US$20,000 or more, 'over' above US$25,000. */
  level: VatLevel | null;
  /** Some of the 12 months are before the Start date and none of them was entered. */
  beforeStartBlank: boolean;
  /** The notice shows on Home: the level is reached and the User has not tapped Got it for it (or a higher one). */
  onHome: boolean;
};

const MONEY_LIST = MONEY_ACCOUNTS.map((a) => `'${a}'`).join(", ");

export function money(db: Db, clock: () => number) {
  const seen = (): Set<string> =>
    new Set(
      db.all("SELECT level FROM vat_notice_seen").map((r) => String(r.level)),
    );

  return {
    /** The VAT threshold over the last 12 months to today. */
    vat(): VatThreshold {
      const to = todayAt(clock());
      // The day after the same date a year ago: 12 months to the day, also across 29 February.
      const from = addMonths(addDays(to, 1), -12);
      // Each Invoice counts at the earlier of its issue date and the date its
      // Job's work finished (while the Job stands Done).
      const sales = db.get(
        `SELECT coalesce(sum(total), 0) AS total FROM (
           SELECT d.total, CASE WHEN e.event = 'done' AND e.finished_on < d.issue_date THEN e.finished_on ELSE d.issue_date END AS counted
           FROM document d
           LEFT JOIN job_event e ON e.rowid = (SELECT max(rowid) FROM job_event WHERE job_id = d.job_id)
           WHERE d.type = 'INV' AND d.number IS NOT NULL AND d.deleted_at IS NULL
             AND d.id NOT IN (SELECT document_id FROM cancellation))
         WHERE counted BETWEEN ? AND ?`,
        [from, to],
      );
      // A month before the Start date counts while its last day is in the 12 months.
      const months = salesBeforeStart(db).filter(
        (x) => dayBefore(addMonths(`${x.month}-01`, 1)) >= from,
      );
      const total =
        Number(sales?.total) + months.reduce((n, x) => n + (x.amount ?? 0), 0);
      const level: VatLevel | null =
        total > VAT_OVER ? "over" : total >= VAT_REACHED ? "reached" : null;
      const s = seen();
      return {
        from,
        to,
        total,
        level,
        beforeStartBlank:
          months.length > 0 && months.every((x) => x.amount === null),
        onHome: level !== null && !s.has("over") && !s.has(level),
      };
    },

    /** Got it: the VAT notice at its current level leaves Home, and shows only on Money. */
    gotIt() {
      const v = this.vat();
      if (v.level === null || seen().has(v.level)) return;
      db.insert("vat_notice_seen", {
        level: v.level,
        seen_on: v.to,
        total: v.total,
      });
    },

    /** The figures for the dates. */
    figures({ from, to }: DateRange): MoneyFigures {
      const rows = db.all(
        `SELECT l.account_code AS account, e.source_kind AS kind, e.reverses_id IS NOT NULL AS reverse,
           sum(l.debit) - sum(l.credit) AS net
         FROM journal_line l JOIN journal_entry e ON e.id = l.journal_entry_id
         WHERE l.account_code IN (${MONEY_LIST}) AND e.accounting_date BETWEEN ? AND ?
         GROUP BY 1, 2, 3`,
        [from, to],
      );
      let payments = 0;
      let refunds = 0;
      let cancelled = 0;
      const by = new Map<string, Cents>();
      for (const r of rows) {
        const net = Number(r.net);
        if (Number(r.reverse) === 1) cancelled -= net;
        else if (r.kind === "refund") refunds -= net;
        else payments += net;
        by.set(String(r.account), (by.get(String(r.account)) ?? 0) + net);
      }
      // Only Invoices post to Sales from the source 'invoice'; the hidden
      // period-end adjustments must use a source of their own.
      const s = db.get(
        `SELECT coalesce(sum(CASE WHEN e.reverses_id IS NULL THEN l.credit - l.debit END), 0) AS issued,
           coalesce(sum(CASE WHEN e.reverses_id IS NOT NULL THEN l.debit - l.credit END), 0) AS cancelled
         FROM journal_line l JOIN journal_entry e ON e.id = l.journal_entry_id
         WHERE l.account_code = ? AND e.source_kind = 'invoice' AND e.accounting_date BETWEEN ? AND ?`,
        [ACCOUNT.sales, from, to],
      );
      const issued = Number(s?.issued);
      const salesCancelled = Number(s?.cancelled);
      const balance = (a: AccountCode, side: "debit" | "credit") => {
        const [plus, minus] =
          side === "debit" ? ["debit", "credit"] : ["credit", "debit"];
        const r = db.get(
          `SELECT coalesce(sum(l.${plus}), 0) - coalesce(sum(l.${minus}), 0) AS net
           FROM journal_line l JOIN journal_entry e ON e.id = l.journal_entry_id
           WHERE l.account_code = ? AND e.accounting_date <= ?`,
          [a, to],
        );
        return Number(r?.net);
      };
      return {
        received: payments - refunds - cancelled,
        payments,
        refunds,
        cancelled,
        byMethod: MONEY_ACCOUNTS.filter((a) => (by.get(a) ?? 0) !== 0).map(
          (a) => ({ name: nameOf(a), amount: by.get(a)! }),
        ),
        sales: {
          issued,
          cancelled: salesCancelled,
          net: issued - salesCancelled,
        },
        on: {
          date: to,
          owed: balance(ACCOUNT.customersOwe, "debit"),
          deposits: balance(ACCOUNT.depositsHeld, "credit"),
          credit: balance(ACCOUNT.creditHeld, "credit"),
        },
      };
    },
  };
}

const nameOf = (a: AccountCode) =>
  a === ACCOUNT.otherMoney ? "Other" : ACCOUNTS[a].name;

export type Money = ReturnType<typeof money>;

export type RangeChoice = "this-month" | "last-month" | "this-year";

/** The dates of a ready-made choice on the Money tab, never past today. */
export function rangeFor(choice: RangeChoice, today: string): DateRange {
  if (choice === "this-month") return { from: monthStart(today), to: today };
  if (choice === "this-year")
    return { from: `${today.slice(0, 4)}-01-01`, to: today };
  const thisMonth = monthStart(today);
  return { from: addMonths(thisMonth, -1), to: dayBefore(thisMonth) };
}

/** What is wrong with dates the User chose, or null. */
export function rangeProblem({ from, to }: DateRange): string | null {
  return from > to
    ? "The From date is after the To date. Pick dates the right way round."
    : null;
}
