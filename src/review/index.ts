// The Review and the hidden period-end adjustments (spec section 9, decision
// in .scratch/mhizha-v1/issues/19-accounting-foundation.md).
//
// The Review: at the end of each Accounting period, a list of plain sentences
// with buttons that use only actions the app already has. It can be done in
// parts and never blocks work. Each answer is kept with its date and not asked
// again in that period. It is finished once nothing is left to answer;
// version 1 locks nothing.
//
// Period-end adjustments, never shown: invoiced but not finished (debit
// Sales, credit Unearned income) and finished but not invoiced (debit
// Unbilled work, credit Sales), one per Job, dated the last day of the period
// and reversed on the first day of the next. They post when the Review is
// finished, or at the end of the next period from what is known. While the
// period is open (until the end of the next period) a change in the facts
// withdraws them (both entries reversed, with the same dates) and posts them
// again. They use their own source, so the sales shown, Documents, balances
// and the VAT total never see them.
import {
  formatUsd,
  PAYMENT_METHOD_NAMES,
  postings,
  type Cents,
  type EntryLine,
  type PaymentMethod,
} from "../core";
import { writtenOff } from "../ledger/corrections";
import type { Db } from "../db";
import { addDays, MONTHS, type PlainDate, shortDate, todayAt } from "../dates";
import { documents } from "../documents";
import { customerOwes, postEntry, reverseEntry } from "../ledger";
import { people, readPhones, type Phone } from "../people";
import { appliedTo } from "../ledger/allocations";
import { payments } from "../payments";
import type { Sub } from "../navigation";
import { periodContaining } from "../setup/period";
import { periodSetting, setupStatus, startDate } from "../setup/store";
import { DOCUMENT_TYPES, type DocumentType } from "../numbers";
import { reentry } from "../reentry";

import { ADJUSTMENT_SOURCE } from "./adjustments";

export { ADJUSTMENT_SOURCE };

/** A Job open with nothing recorded for this many days is asked about. */
export const IDLE_DAYS = 60;

export type Period = { start: PlainDate; end: PlainDate };

/** What a button does. Plain answers are only kept; the others use an existing action first. */
export type ReviewAction =
  | { kind: "answer"; label: string }
  /** Asks for the date work finished, then marks the Job Done. */
  | { kind: "finished"; label: string; jobId: string; jobTitle: string }
  | { kind: "dropped"; label: string; jobId: string }
  /** Starts a Draft Invoice for the Job and opens it. */
  | { kind: "make-invoice"; label: string; customerId: string; jobId: string }
  | { kind: "call"; label: string; phone: string }
  /** Asks for a reason, then writes off what is owed. */
  | { kind: "write-off"; label: string; invoiceId: string; name: string }
  | { kind: "keep-as-credit"; label: string; quotationId: string }
  | { kind: "apply-credit"; label: string; customerId: string }
  | { kind: "delete-draft"; label: string; draftId: string }
  /** Opens a screen where the User acts; the item goes once the facts change. */
  | { kind: "open"; label: string; sub: Sub }
  /**
   * Enter again a number issued after the Backup: opens its Draft
   * (`draftId`), or starts one (an Invoice or Quotation) or the Payment or
   * Refund for it. For a Lost number, Lost is undone first.
   */
  | {
      kind: "enter-again";
      label: string;
      type: DocumentType;
      number: number;
      printed: string;
      draftId: string | null;
      lost: boolean;
    }
  /** Asks for a reason, then marks the number Lost. */
  | {
      kind: "mark-lost";
      label: string;
      type: DocumentType;
      number: number;
      printed: string;
    };

/** One number in a Review item after a Restore, with what can be done with it. */
export type ReviewNumber = {
  label: string;
  note: string;
  actions: ReviewAction[];
};

export type ReviewItem = {
  /** Stable for the same thing across periods. */
  key: string;
  sentence: string;
  actions: ReviewAction[];
  /** After a Restore: each number issued after the Backup, with its own buttons. */
  numbers?: ReviewNumber[];
};

export type ReviewCard = { title: string; periodName: string; count: number };

export type OpenReview = Period & {
  /** "October", "October to December", "January to December 2026"; empty when no period has ended and only numbers after a Restore are asked about. */
  name: string;
  items: ReviewItem[];
  finishedOn: PlainDate | null;
};

export type Answer = {
  periodStart: PlainDate;
  key: string;
  answer: string;
  answeredOn: PlainDate;
};

// Answers that settle a thing for good, not just for one period.
const FOR_GOOD = new Set(["No charge", "Both are real"]);

/** "October"; "October to December"; "January to December 2026"; "March 2026 to February 2027". */
export function periodName(p: Period): string {
  const [y1, m1] = [p.start.slice(0, 4), Number(p.start.slice(5, 7))];
  const [y2, m2] = [p.end.slice(0, 4), Number(p.end.slice(5, 7))];
  const month = (m: number) => MONTHS[m - 1]!;
  if (y1 === y2 && m1 === m2) return month(m1);
  if (m2 - m1 === 11 || (y1 !== y2 && (m2 + 12 - m1) % 12 === 11)) {
    return y1 === y2
      ? `${month(m1)} to ${month(m2)} ${y1}`
      : `${month(m1)} ${y1} to ${month(m2)} ${y2}`;
  }
  return `${month(m1)} to ${month(m2)}`;
}

const plural = (n: number) => (n === 1 ? "1 item" : `${n} items`);

export function review(db: Db, clock: () => number) {
  const today = () => todayAt(clock());
  const docs = documents(db, clock);
  const pay = payments(db, clock);
  const folk = people(db, today);
  const again = reentry(db, clock);

  /** One item per type with numbers issued after the Backup not yet entered again or Lost. Never answered: they go once each number is dealt with. */
  function restoreItems(): ReviewItem[] {
    return again.open().map((g) => ({
      key: `restore:${g.type}`,
      sentence: g.sentence,
      actions: [],
      numbers: g.numbers.map((n): ReviewNumber => {
        const base = { type: n.type, number: n.number, printed: n.printed };
        const enter = (
          label: string,
          draftId: string | null,
          lost: boolean,
        ): ReviewAction => ({
          kind: "enter-again",
          label,
          ...base,
          draftId,
          lost,
        });
        switch (n.state.kind) {
          case "missing":
            return {
              label: n.printed,
              note: "Not entered yet",
              actions: [
                enter("Enter again", null, false),
                { kind: "mark-lost", label: "Mark as lost", ...base },
              ],
            };
          case "draft":
            return {
              label: n.printed,
              note: "Draft started",
              actions: [enter("Finish", n.state.draftId, false)],
            };
          case "entered":
            return {
              label: n.printed,
              note: "Entered again",
              actions: [
                {
                  kind: "open",
                  label: "Open",
                  sub: { screen: "document", id: n.state.documentId },
                },
              ],
            };
          case "lost":
            return {
              label: n.printed,
              note: `Lost: ${n.state.reason}`,
              actions: [enter("Enter again", null, true)],
            };
        }
      }),
    }));
  }

  const periodAt = (date: PlainDate): Period =>
    periodContaining(date, periodSetting(db, date));

  /** Every Accounting period that has ended, from the one holding the Start date. */
  function endedPeriods(): Period[] {
    if (setupStatus(db) === "new") return [];
    const out: Period[] = [];
    const now = today();
    for (
      let p = periodAt(startDate(db));
      p.end < now;
      p = periodAt(addDays(p.end, 1))
    )
      out.push(p);
    return out;
  }

  function row(p: Period) {
    const r = db.get(
      "SELECT id, finished_on, settled_on FROM review_period WHERE period_start = ?",
      [p.start],
    );
    if (r)
      return {
        id: String(r.id),
        finishedOn: r.finished_on == null ? null : String(r.finished_on),
        settledOn: r.settled_on == null ? null : String(r.settled_on),
      };
    const id = db.insert("review_period", {
      period_start: p.start,
      period_end: p.end,
    });
    return { id, finishedOn: null, settledOn: null };
  }

  // --- What the records say about Jobs ---

  type JobFacts = {
    id: string;
    title: string;
    customerId: string;
    customer: string;
    phones: Phone[];
    event: string;
    finishedOn: string;
    createdOn: string;
  };
  function jobs(end: PlainDate): JobFacts[] {
    return db
      .all(
        `SELECT j.id, j.title, j.customer_id, c.name AS customer, c.phones, e.event, e.finished_on, j.created_at
         FROM job j JOIN customer c ON c.id = j.customer_id
         JOIN job_event e ON e.rowid = (SELECT max(rowid) FROM job_event WHERE job_id = j.id)
         ORDER BY j.created_at, j.rowid`,
      )
      .map((r) => ({
        id: String(r.id),
        title: String(r.title),
        customerId: String(r.customer_id),
        customer: String(r.customer),
        phones: readPhones(String(r.phones)),
        event: String(r.event),
        finishedOn: r.finished_on == null ? "" : String(r.finished_on),
        createdOn: todayAt(Date.parse(String(r.created_at))),
      }))
      .filter((j) => j.createdOn <= end);
  }
  const finishedBy = (j: JobFacts, end: PlainDate) =>
    j.event === "done" && j.finishedOn <= end;

  /** Issued Invoices on the Job not Cancelled now. */
  const activeInvoices = (jobId: string) =>
    db.all(
      `SELECT id, total, issue_date, printed_number FROM document
       WHERE type = 'INV' AND number IS NOT NULL AND deleted_at IS NULL AND job_id = ?
         AND id NOT IN (SELECT document_id FROM cancellation) ORDER BY issue_date, number`,
      [jobId],
    );

  /** Issued Invoices on the Job by the end of the period and not Cancelled by then, less Write-offs standing then. */
  function invoicedBy(jobId: string, end: PlainDate): Cents {
    const r = db.get(
      `SELECT coalesce(sum(d.total), 0) - coalesce(sum(
           (SELECT coalesce(sum(w.amount), 0) FROM write_off w
            WHERE w.to_id = d.id AND w.write_off_date <= ? AND (w.undone_on IS NULL OR w.undone_on > ?))), 0) AS n
       FROM document d
       WHERE d.type = 'INV' AND d.number IS NOT NULL AND d.deleted_at IS NULL AND d.job_id = ? AND d.issue_date <= ?
         AND d.id NOT IN (SELECT document_id FROM cancellation WHERE cancel_date <= ?)`,
      [end, end, jobId, end, end],
    );
    return Number(r?.n ?? 0);
  }

  /** The Total of the Job's accepted Quotations (after Discount), latest Revisions only. */
  function acceptedQuoted(jobId: string): Cents {
    return db
      .all(
        "SELECT id, total FROM document WHERE type = 'QUO' AND number IS NOT NULL AND job_id = ?",
        [jobId],
      )
      .filter((r) => docs.quotation(String(r.id)).status === "accepted")
      .reduce((n, r) => n + Number(r.total), 0);
  }

  const answeredForGood = (key: string) =>
    db
      .all("SELECT answer FROM review_answer WHERE item_key = ?", [key])
      .some((r) => FOR_GOOD.has(String(r.answer)));

  // --- The adjustments ---

  /** What each Job's adjustment for the period comes to, from what is known now. */
  function adjustmentsFor(
    p: Period,
  ): Map<string, { kind: "unearned" | "unbilled"; amount: Cents }> {
    const out = new Map<
      string,
      { kind: "unearned" | "unbilled"; amount: Cents }
    >();
    for (const j of jobs(p.end)) {
      const invoiced = invoicedBy(j.id, p.end);
      if (!finishedBy(j, p.end)) {
        // Invoiced but not finished. A Dropped Job is left alone: no amount is guessed.
        if (j.event !== "dropped" && invoiced > 0)
          out.set(j.id, { kind: "unearned", amount: invoiced });
        continue;
      }
      if (answeredForGood(`job-finished:${j.id}`)) continue; // No charge posts nothing.
      // Finished but not invoiced: the Invoice itself if issued by now, otherwise
      // the accepted Quotation after Discount less what was invoiced.
      const later = activeInvoices(j.id)
        .filter((r) => String(r.issue_date) > p.end)
        .reduce((n, r) => n + Number(r.total), 0);
      const amount =
        later > 0 ? later : Math.max(0, acceptedQuoted(j.id) - invoiced);
      if (amount > 0) out.set(j.id, { kind: "unbilled", amount });
    }
    return out;
  }

  const swap = (lines: EntryLine[]): EntryLine[] =>
    lines.map((l) => ({ ...l, side: l.side === "debit" ? "credit" : "debit" }));

  /** Brings the period's adjustments in line with what is known now. */
  function syncAdjustments(p: Period) {
    db.transaction(() => {
      const want = adjustmentsFor(p);
      const nextStart = addDays(p.end, 1);
      const recordedAt = new Date(clock()).toISOString();
      for (const r of db.all(
        "SELECT * FROM period_adjustment WHERE period_start = ? AND withdrawn_on IS NULL",
        [p.start],
      )) {
        const jobId = String(r.job_id);
        const w = want.get(jobId);
        if (w && w.kind === r.kind && w.amount === Number(r.amount)) {
          want.delete(jobId);
          continue;
        }
        const reason = "Worked out again: the facts changed";
        const a = reverseEntry(db, String(r.entry_id), {
          accountingDate: p.end,
          recordedAt,
          reason,
        });
        const b = reverseEntry(db, String(r.reversal_entry_id), {
          accountingDate: nextStart,
          recordedAt,
          reason,
        });
        db.update("period_adjustment", String(r.id), {
          withdrawn_on: today(),
          withdraw_entry_id: a,
          withdraw_reversal_id: b,
        });
      }
      for (const [jobId, w] of want) {
        const lines =
          w.kind === "unearned"
            ? postings.unearned({ amount: w.amount })
            : postings.unbilled({ amount: w.amount });
        const source = { kind: ADJUSTMENT_SOURCE, id: jobId };
        const what =
          w.kind === "unearned"
            ? "Invoiced but not finished"
            : "Finished but not invoiced";
        const entry = postEntry(db, {
          accountingDate: p.end,
          recordedAt,
          source,
          lines,
          adjustment: true,
          reason: what,
        });
        const reversal = postEntry(db, {
          accountingDate: nextStart,
          recordedAt,
          source,
          lines: swap(lines),
          adjustment: true,
          reason: `${what}: reversed on the first day of the next period`,
        });
        db.insert("period_adjustment", {
          period_start: p.start,
          period_end: p.end,
          job_id: jobId,
          kind: w.kind,
          amount: w.amount,
          entry_id: entry,
          reversal_entry_id: reversal,
        });
      }
    });
  }

  // --- The items ---

  function answeredIn(p: Period): Set<string> {
    return new Set(
      db
        .all("SELECT item_key FROM review_answer WHERE period_start = ?", [
          p.start,
        ])
        .map((r) => String(r.item_key)),
    );
  }

  function findItems(p: Period): ReviewItem[] {
    const out: ReviewItem[] = [];
    const answered = answeredIn(p);
    const add = (item: ReviewItem) => {
      if (!answered.has(item.key) && !answeredForGood(item.key)) out.push(item);
    };
    const end = p.end;
    const finished = (j: JobFacts): ReviewAction => ({
      kind: "finished",
      label: "Finished",
      jobId: j.id,
      jobTitle: j.title,
    });

    // Jobs: finished with no Invoice; invoiced, not finished; idle for 60 days.
    for (const j of jobs(end)) {
      const name = `${j.title} for ${j.customer}`;
      const invoices = activeInvoices(j.id);
      if (finishedBy(j, end) && invoices.length === 0) {
        add({
          key: `job-finished:${j.id}`,
          sentence: `${name} is finished, but has no Invoice.`,
          actions: [
            {
              kind: "make-invoice",
              label: "Make Invoice",
              customerId: j.customerId,
              jobId: j.id,
            },
            { kind: "answer", label: "No charge" },
            { kind: "answer", label: "Remind me later" },
          ],
        });
      } else if (
        j.event !== "done" &&
        j.event !== "dropped" &&
        invoices.some((r) => String(r.issue_date) <= end)
      ) {
        add({
          key: `job-invoiced:${j.id}`,
          sentence: `${name} has an Invoice, but is not marked finished.`,
          actions: [finished(j), { kind: "answer", label: "Still working" }],
        });
      } else if (j.event !== "done" && j.event !== "dropped") {
        const last = db.get(
          `SELECT max(t) AS t FROM (SELECT created_at AS t FROM job WHERE id = ?1
             UNION ALL SELECT created_at FROM job_event WHERE job_id = ?1
             UNION ALL SELECT changed_at FROM document WHERE job_id = ?1)`,
          [j.id],
        );
        const lastOn = todayAt(Date.parse(String(last?.t)));
        if (lastOn <= addDays(end, -IDLE_DAYS)) {
          add({
            key: `job-idle:${j.id}`,
            sentence: `Nothing has been recorded on ${name} for ${IDLE_DAYS} days.`,
            actions: [
              finished(j),
              { kind: "answer", label: "Still working" },
              { kind: "dropped", label: "Dropped", jobId: j.id },
            ],
          });
        }
      }
    }

    // Invoices overdue by the end of the period.
    for (const x of docs
      .list({ filter: "invoices" })
      .filter((x) => x.status === "overdue")
      .reverse()) {
      const issued = docs.issued(x.id);
      if (issued.dueDate > end) continue;
      const owed = x.total - appliedTo(db, x.id) - writtenOff(db, x.id);
      const phone = folk.customer(issued.customerId).phones[0]?.number;
      add({
        key: `overdue:${x.id}`,
        sentence: `${x.title} to ${x.customerName} is overdue: ${formatUsd(owed)} owed since ${shortDate(issued.dueDate)}.`,
        actions: [
          {
            kind: "open",
            label: "Payment received",
            sub: {
              screen: "payment",
              customerId: issued.customerId,
              startsOn: { kind: "invoice", id: x.id },
            },
          },
          ...(phone ? [{ kind: "call" as const, label: "Call", phone }] : []),
          {
            kind: "write-off",
            label: "Never going to pay",
            invoiceId: x.id,
            name: x.title,
          },
          { kind: "answer", label: "Still waiting" },
        ],
      });
    }

    // Deposits held on a finished or dropped Job.
    for (const j of jobs(end).filter(
      (j) => j.event === "done" || j.event === "dropped",
    )) {
      for (const dep of pay.depositsOnJob(j.id)) {
        add({
          key: `deposit:${dep.quotationId}`,
          sentence: `You hold a Deposit of ${formatUsd(dep.held)} from ${j.customer} on ${dep.number}, and its Job is ${j.event === "done" ? "finished" : "dropped"}.`,
          actions: [
            {
              kind: "open",
              label: "Use on an Invoice",
              sub: { screen: "document", id: dep.quotationId },
            },
            {
              kind: "keep-as-credit",
              label: "Keep as Credit",
              quotationId: dep.quotationId,
            },
            {
              kind: "open",
              label: "Refund",
              sub: {
                screen: "refund",
                customerId: j.customerId,
                quotationId: dep.quotationId,
              },
            },
          ],
        });
      }
    }

    // Credit held while money is owed.
    for (const c of db.all("SELECT id, name FROM customer ORDER BY name")) {
      const id = String(c.id);
      const credit = pay.creditHeld(id);
      const owes = credit > 0 ? customerOwes(db, id) : 0;
      if (credit > 0 && owes > 0) {
        add({
          key: `credit:${id}`,
          sentence: `You hold ${formatUsd(credit)} Credit for ${String(c.name)}, who owes you ${formatUsd(owes)}.`,
          actions: [
            { kind: "apply-credit", label: "Apply Credit", customerId: id },
            { kind: "answer", label: "Leave" },
          ],
        });
      }
    }

    // Two Payments that look the same: one Customer, amount, method and day.
    const paymentRows = db.all(
      `SELECT p.id, p.customer_id, p.amount, p.method_code, p.date_received, p.receipt_id, d.printed_number, c.name
       FROM payment p JOIN document d ON d.id = p.receipt_id JOIN customer c ON c.id = p.customer_id
       WHERE p.date_received BETWEEN ? AND ? AND p.receipt_id NOT IN (SELECT document_id FROM cancellation)
       ORDER BY p.date_received, d.number`,
      [p.start, end],
    );
    paymentRows.forEach((a, i) => {
      for (const b of paymentRows.slice(i + 1)) {
        if (
          a.customer_id !== b.customer_id ||
          a.amount !== b.amount ||
          a.method_code !== b.method_code ||
          a.date_received !== b.date_received
        )
          continue;
        add({
          key: `payments:${String(a.id)}:${String(b.id)}`,
          sentence: `Two Payments from ${String(a.name)} look the same: ${formatUsd(Number(a.amount))} in ${PAYMENT_METHOD_NAMES[a.method_code as PaymentMethod]} on ${shortDate(String(a.date_received))} (${String(a.printed_number)} and ${String(b.printed_number)}).`,
          actions: [
            { kind: "answer", label: "Both are real" },
            {
              kind: "open",
              label: "Cancel one",
              sub: { screen: "document", id: String(b.receipt_id) },
            },
          ],
        });
      }
    });

    // Two Invoices that look the same: one Customer, Job and Total in the period.
    const invoiceRows = db.all(
      `SELECT d.id, d.customer_id, d.job_id, d.total, d.printed_number, c.name, j.title FROM document d
       JOIN customer c ON c.id = d.customer_id LEFT JOIN job j ON j.id = d.job_id
       WHERE d.type = 'INV' AND d.number IS NOT NULL AND d.issue_date BETWEEN ? AND ?
         AND d.id NOT IN (SELECT document_id FROM cancellation) ORDER BY d.number`,
      [p.start, end],
    );
    invoiceRows.forEach((a, i) => {
      for (const b of invoiceRows.slice(i + 1)) {
        if (
          a.customer_id !== b.customer_id ||
          a.job_id !== b.job_id ||
          a.total !== b.total
        )
          continue;
        const job = a.title == null ? "" : ` for ${String(a.title)}`;
        add({
          key: `invoices:${String(a.id)}:${String(b.id)}`,
          sentence: `Two Invoices to ${String(a.name)} look the same: ${formatUsd(Number(a.total))}${job} (${String(a.printed_number)} and ${String(b.printed_number)}).`,
          actions: [
            { kind: "answer", label: "Both are real" },
            {
              kind: "open",
              label: "Cancel one",
              sub: { screen: "document", id: String(b.id) },
            },
          ],
        });
      }
    });

    // Drafts started by the end of the period and never issued.
    for (const x of db.all(
      `SELECT d.id, d.type, d.created_at, c.name FROM document d JOIN customer c ON c.id = d.customer_id
       WHERE d.number IS NULL AND d.deleted_at IS NULL ORDER BY d.created_at`,
    )) {
      if (todayAt(Date.parse(String(x.created_at))) > end) continue;
      const id = String(x.id);
      add({
        key: `draft:${id}`,
        sentence: `A Draft ${DOCUMENT_TYPES[x.type as DocumentType].name} for ${String(x.name)} was never issued.`,
        actions: [
          { kind: "open", label: "Finish", sub: { screen: "document", id } },
          { kind: "delete-draft", label: "Delete", draftId: id },
          { kind: "answer", label: "Keep" },
        ],
      });
    }
    return out;
  }

  /** Marks the Review finished once nothing is left, and posts its adjustments. */
  function finishIfDone(p: Period, items: ReviewItem[]) {
    const r = row(p);
    if (r.finishedOn || items.length > 0) return;
    db.transaction(() => {
      db.update("review_period", r.id, { finished_on: today() });
      syncAdjustments(p);
    });
  }

  const latest = (): Period | null => endedPeriods().at(-1) ?? null;

  return {
    /**
     * Run when Home opens: finishes the latest Review once nothing is left,
     * keeps the adjustments of open periods in line with the facts, posts any
     * not posted by the end of the next period, and returns the Open review
     * card, or null when there is nothing to offer.
     */
    sweep(): ReviewCard | null {
      const ended = endedPeriods();
      const last = ended.at(-1);
      const restore = restoreItems().length;
      const onlyRestore = (): ReviewCard | null =>
        restore === 0
          ? null
          : {
              title: `Numbers issued after your last Backup: ${plural(restore)}`,
              periodName: "",
              count: restore,
            };
      if (!last) return onlyRestore();
      const items = findItems(last);
      finishIfDone(last, items);
      const now = today();
      for (const p of ended) {
        const r = row(p);
        if (r.settledOn) continue;
        const closes = periodAt(addDays(p.end, 1)).end;
        if (now > closes) {
          db.transaction(() => {
            syncAdjustments(p);
            db.update("review_period", r.id, { settled_on: now });
          });
        } else if (r.finishedOn) syncAdjustments(p);
      }
      if (row(last).finishedOn || items.length === 0) return onlyRestore();
      const name = periodName(last);
      const count = restore + items.length;
      return {
        title: `Your ${name} review is ready: ${plural(count)}`,
        periodName: name,
        count,
      };
    },

    /** The Review of the latest period that has ended, with what is left to answer; null before the first ends. */
    current(): OpenReview | null {
      const p = latest();
      const restore = restoreItems();
      if (!p) {
        if (restore.length === 0) return null;
        return {
          ...periodAt(today()),
          name: "",
          items: restore,
          finishedOn: null,
        };
      }
      return {
        ...p,
        name: periodName(p),
        items: [...restore, ...findItems(p)],
        finishedOn: row(p).finishedOn,
      };
    },

    /** Numbers marked Lost after a Restore; each can be undone to enter it again. */
    lost: () => again.lost(),

    /** When the first Review will be ready: the day after the first period ends. */
    firstReady(): PlainDate | null {
      if (setupStatus(db) === "new") return null;
      return addDays(periodAt(startDate(db)).end, 1);
    },

    /** Keeps an answer, with today's date, for the item in the latest Review. */
    answer(key: string, answer: string) {
      const p = latest();
      if (!p) throw new Error("No Review is open");
      db.transaction(() => {
        row(p);
        if (!answeredIn(p).has(key))
          db.insert("review_answer", {
            period_start: p.start,
            item_key: key,
            answer,
            answered_on: today(),
          });
        finishIfDone(p, findItems(p));
      });
    },

    /**
     * Does what a button says with the app's own actions, then keeps the
     * answer. Buttons that open a screen (kind 'open', 'make-invoice', 'call',
     * 'write-off') are done by the screen; it calls `answer` after a Write-off.
     */
    act(
      item: ReviewItem,
      action: ReviewAction,
      more: { finishedOn?: PlainDate } = {},
    ) {
      db.transaction(() => {
        switch (action.kind) {
          case "finished":
            folk.markDone(action.jobId, more.finishedOn ?? today());
            break;
          case "dropped":
            folk.markDropped(action.jobId);
            break;
          case "keep-as-credit":
            pay.moveToCredit(action.quotationId);
            break;
          case "apply-credit":
            pay.applyCreditToOwing(action.customerId);
            break;
          case "delete-draft":
            docs.deleteDraft(action.draftId);
            break;
          case "answer":
            break;
          default:
            throw new Error(`${action.label} is done on its own screen`);
        }
        this.answer(item.key, action.label);
      });
    },

    /** Every answer kept, oldest first. */
    answers(): Answer[] {
      return db
        .all(
          "SELECT period_start, item_key, answer, answered_on FROM review_answer ORDER BY rowid",
        )
        .map((r) => ({
          periodStart: String(r.period_start),
          key: String(r.item_key),
          answer: String(r.answer),
          answeredOn: String(r.answered_on),
        }));
    },
  };
}

export type Review = ReturnType<typeof review>;
