// Issuing a Draft, and reading an Issued Document back.
import {
  formatUsd,
  invoiceStatus,
  issuableTotals,
  MoneyError,
  postings,
  sumInWords,
  type Cents,
  type Totals,
} from "../core";
import type { Row } from "../db";
import { lastRecordedAt, postEntry } from "../ledger";
import { cancellationOf, writtenOff } from "../ledger/corrections";
import { appliedTo } from "../ledger/allocations";
import { applyCredit, creditHeld } from "./credit";
import type { Reentry } from "./receipts";
import { applyDeposit, depositHeld } from "./deposits";
import type { FrozenCopy } from "../pdf/frozen";
import { InputError } from "../core";
import { addDays, longDateTime, shortDate, TIME_ZONE, todayAt } from "../dates";
import {
  businessDetails,
  paymentDueDays,
  quotationValidDays,
} from "../setup/store";
import { DOCUMENT_TYPES, type DocumentType } from "../numbers";
import { reentryProblems } from "../reentry/records";
import { signer, SIGNATURE_NEEDED } from "../setup/user";
import { discountOf, TAX_STATUS, type Rows } from "./rows";
import type { Drafts } from "./drafts";
import type { Issued } from "./types";

/** A total over this many times the largest Issued Invoice is checked with the User first. */
const LARGE_TIMES = 10;
/** The check needs this many Issued Invoices to compare with. */
const LARGE_AFTER = 5;

/** What the User is told about an unusually large Total before it is issued. */
export function largeTotalText(largest: Cents): string {
  return `This total is over ten times your largest Invoice, ${formatUsd(largest)}.`;
}

export function issuing(k: Rows, drafts: Drafts) {
  const {
    db,
    clock,
    row,
    lines,
    jobProblem,
    docNumbers,
    frozenCopy,
    statusOf,
    invoicesFrom,
    share,
  } = k;

  /** The Total, when it is over ten times the largest Invoice issued and not Cancelled, with five or more of them; else null. */
  function largeTotal(total: Cents): { total: Cents; largest: Cents } | null {
    const r = db.get(
      `SELECT count(*) AS n, coalesce(max(total), 0) AS largest FROM document
       WHERE type = 'INV' AND number IS NOT NULL AND deleted_at IS NULL
         AND id NOT IN (SELECT document_id FROM cancellation)`,
    );
    const largest = Number(r?.largest ?? 0);
    if (Number(r?.n ?? 0) < LARGE_AFTER || total <= largest * LARGE_TIMES)
      return null;
    return { total, largest };
  }

  return {
    /** Whether issuing this Draft asks the User to confirm its Total first: see `issue`'s `largeTotalConfirmed`. */
    largeTotal(id: string): { total: Cents; largest: Cents } | null {
      return largeTotal(drafts.draft(id).totals.total);
    },

    /**
     * Issues a Draft: number, date and time, frozen copy and tax status, all in
     * one save. An Invoice also posts Customers owe / Sales; a Quotation posts
     * nothing. A Revision keeps its Quotation's number with the next Rev.
     * An Invoice from a Quotation applies the Deposit held on it, up to its
     * Total, with a "Deposit applied" Receipt in the same save; `deposit`
     * applies less (0: none), and the rest waits. `credit` applies that much
     * of the Customer's Credit, once the User agrees, with a "Credit applied"
     * Receipt in the same save. An Invoice entered again issues those
     * Receipts under their own numbers (`depositReceipt`, `creditReceipt`,
     * each a REC number issued after the Backup) on its first issue date.
     * A Total over ten times the largest Issued Invoice (once there are five)
     * is refused until the User confirms it (`largeTotalConfirmed`).
     * Returns the printed number.
     */
    issue(
      id: string,
      options: {
        deposit?: Cents;
        credit?: Cents;
        depositReceipt?: number;
        creditReceipt?: number;
        largeTotalConfirmed?: boolean;
      } = {},
    ): string {
      return db.transaction(() => {
        const draft = drafts.draft(id);
        const name = DOCUMENT_TYPES[draft.type].name;
        const at = clock();
        const issuedAt = new Date(at).toISOString();
        // Entered again after a Restore: dated the day it was first issued, under its own number.
        const reentry = draft.reentry;
        const problems: Record<string, string> = reentry
          ? reentryProblems(db, draft.type, reentry.number, reentry.issueDate)
          : {};
        const issueDate = reentry?.issueDate ?? todayAt(at);
        const onIssue = reentry
          ? `the issue date, ${shortDate(issueDate)}`
          : "today";
        const last = lastRecordedAt(db);
        if (last !== null && issuedAt < last)
          problems.clock = `The phone's clock is earlier than your last record (${longDateTime(last)}). Set the phone's date and time right, then issue.`;
        if (draft.jobId === null)
          problems.job = `Pick the Job this ${name} is for.`;
        else {
          const jp = jobProblem(draft.customerId, draft.jobId);
          if (jp) problems.job = jp;
        }
        let totals: Totals | null = null;
        try {
          totals = issuableTotals({
            lines: draft.lines,
            discount: draft.discount ?? undefined,
          });
        } catch (e) {
          if (!(e instanceof MoneyError)) throw e;
          problems[
            draft.lines.length === 0
              ? "lines"
              : draft.totals.error
                ? "discount"
                : "total"
          ] = e.message;
        }
        const large =
          totals && !options.largeTotalConfirmed
            ? largeTotal(totals.total)
            : null;
        if (large) problems.total = largeTotalText(large.largest);
        const quotation = draft.type === "QUO";
        const dueDate = quotation
          ? null
          : (draft.dueDate ?? addDays(issueDate, paymentDueDays(db)));
        if (dueDate !== null && dueDate < issueDate)
          problems.dueDate = reentry
            ? `The due date is before ${onIssue}. Pick that day or a later one.`
            : "The due date is before today. Pick today or a later day.";
        const validUntil = quotation
          ? (draft.validUntil ?? addDays(issueDate, quotationValidDays(db)))
          : null;
        if (validUntil !== null && validUntil < issueDate)
          problems.validUntil = reentry
            ? `Valid until is before ${onIssue}. Pick that day or a later one.`
            : "Valid until is before today. Pick today or a later day.";
        if (
          quotation &&
          totals &&
          draft.depositAsked !== null &&
          draft.depositAsked > totals.total
        )
          problems.depositAsked = `The Deposit asked can't be more than the total, ${formatUsd(totals.total)}.`;

        // A Revision replaces the latest version, which must still be open to change.
        let revisionOf: Row | null = null;
        if (draft.revisesId) {
          revisionOf = row(draft.revisesId);
          const status = statusOf(revisionOf, issueDate);
          if (status === "superseded" || status === "cancelled")
            problems.quotation = `${String(revisionOf.printed_number)} is ${status === "cancelled" ? "Cancelled" : "replaced by a later Revision"}, so this Revision can't be issued.`;
          else if (
            status === "accepted" &&
            invoicesFrom(draft.revisesId).length > 0
          )
            problems.quotation = `${String(revisionOf.printed_number)} has an Invoice from it, so it can no longer be revised.`;
        }
        // An Invoice from a Quotation needs it Accepted, and never takes its Discount twice.
        if (draft.quotationId) {
          const q = row(draft.quotationId);
          if (statusOf(q, issueDate) !== "accepted")
            problems.quotation = `${String(q.printed_number)} is not accepted now. Mark it Accepted, or make the Invoice without it.`;
          const left = share(q, 0).left;
          if (totals && totals.discount > left)
            problems.discount = `At most ${formatUsd(left)} of the Quotation's Discount is left.`;
        }
        let deposit = 0;
        if (draft.quotationId && totals) {
          const most = Math.min(
            depositHeld(db, draft.quotationId),
            totals.total,
          );
          deposit = options.deposit ?? most;
          if (!Number.isSafeInteger(deposit) || deposit < 0 || deposit > most)
            problems.deposit = `Apply at most ${formatUsd(most)} of the Deposit.`;
        }
        const credit = options.credit ?? 0;
        if (credit !== 0 && draft.type === "INV" && totals) {
          const most = Math.min(
            creditHeld(db, draft.customerId),
            totals.total - deposit,
          );
          if (!Number.isSafeInteger(credit) || credit < 0 || credit > most)
            problems.credit = `Apply at most ${formatUsd(Math.max(0, most))} of Credit.`;
        }
        // Entered again: a Receipt it applied was issued with it, so it is entered again under its own number.
        const applied = (
          kind: "deposit" | "credit",
          amount: Cents,
          n: number | undefined,
        ): Reentry | undefined => {
          if (!reentry || amount <= 0) return undefined;
          const field = kind === "deposit" ? "depositReceipt" : "creditReceipt";
          if (n === undefined) {
            problems[field] =
              `Enter the number of its "${kind === "deposit" ? "Deposit" : "Credit"} applied" Receipt, as printed on the Customer's copy of ${reentry.printed}.`;
            return undefined;
          }
          const p = reentryProblems(db, "REC", n, reentry.issueDate);
          if (p.number) problems[field] = p.number;
          return { number: n, issueDate };
        };
        const depositReceipt = applied(
          "deposit",
          deposit,
          options.depositReceipt,
        );
        const creditReceipt = applied("credit", credit, options.creditReceipt);
        if (
          depositReceipt &&
          creditReceipt &&
          depositReceipt.number === creditReceipt.number
        )
          problems.creditReceipt = "The two Receipts have different numbers.";
        const frozen =
          draft.jobId && !problems.job
            ? frozenCopy(draft.customerId, draft.jobId, issueDate)
            : null;
        if (!businessDetails(db))
          problems.business = "Enter your business details in Settings first.";
        if (!signer(db)) problems.signature = SIGNATURE_NEEDED;
        if (Object.keys(problems).length > 0 || !totals)
          throw new InputError(problems);

        let number: number;
        let revision = 1;
        let printed: string;
        if (revisionOf) {
          number = Number(revisionOf.number);
          revision = Number(revisionOf.revision) + 1;
          printed = `${String(revisionOf.printed_number).replace(/ Rev \d+$/, "")} Rev ${revision}`;
        } else if (reentry) {
          // The counter already stands past it: the Restore moved it.
          number = reentry.number;
          printed = reentry.printed;
        } else {
          number = docNumbers.take(draft.type);
          printed = docNumbers.printed(draft.type, number);
        }
        db.update("document", id, {
          number,
          revision,
          printed_number: printed,
          issued_at: issuedAt,
          time_zone: TIME_ZONE,
          issue_date: issueDate,
          due_date: dueDate,
          valid_until: validUntil,
          tax_status: TAX_STATUS,
          subtotal: totals.subtotal,
          discount_cents: totals.discount,
          total: totals.total,
          sum_in_words: sumInWords(totals.total),
          frozen: JSON.stringify(frozen),
        });
        if (draft.type === "INV")
          postEntry(db, {
            accountingDate: issueDate,
            recordedAt: issuedAt,
            source: { kind: "invoice", id },
            lines: postings.invoiceIssued({
              customerId: draft.customerId,
              total: totals.total,
            }),
          });
        if (draft.quotationId && deposit > 0)
          applyDeposit(db, {
            quotationId: draft.quotationId,
            invoiceId: id,
            amount: deposit,
            at,
            reentry: depositReceipt,
          });
        if (draft.type === "INV" && credit > 0)
          applyCredit(db, {
            invoiceId: id,
            amount: credit,
            at,
            reentry: creditReceipt,
          });
        return printed;
      });
    },

    issued(id: string): Issued {
      const r = row(id);
      if (r.number == null) throw new Error(`Document ${id} is a Draft`);
      const total = Number(r.total);
      const dueDate = String(r.due_date ?? r.issue_date);
      const cancelled = cancellationOf(db, id);
      const off = r.type === "INV" ? writtenOff(db, id) : 0;
      const applied = appliedTo(db, id);
      return {
        id,
        type: r.type as DocumentType,
        number: String(r.printed_number),
        customerId: String(r.customer_id),
        jobId: String(r.job_id),
        issuedAt: String(r.issued_at),
        timeZone: String(r.time_zone),
        issueDate: String(r.issue_date),
        dueDate,
        orderNo: String(r.order_no),
        taxStatus: TAX_STATUS,
        lines: lines(id),
        subtotal: Number(r.subtotal),
        discount: Number(r.discount_cents),
        discountKind: discountOf(r),
        total,
        sumInWords: String(r.sum_in_words),
        frozen: JSON.parse(String(r.frozen)) as FrozenCopy,
        status: invoiceStatus(
          {
            total,
            applied,
            writtenOff: off,
            dueDate,
            cancelled: cancelled !== null,
          },
          todayAt(clock()),
        ),
        applied,
        pdfFileId: r.pdf_file_id == null ? null : String(r.pdf_file_id),
        revision: Number(r.revision),
        revisesId: r.revises_id == null ? null : String(r.revises_id),
        quotationId: r.quotation_id == null ? null : String(r.quotation_id),
        validUntil: r.valid_until == null ? null : String(r.valid_until),
        depositAsked: r.deposit_asked == null ? null : Number(r.deposit_asked),
        leadTime: String(r.lead_time),
        writtenOff: off,
        cancelled,
        replacesId: r.replaces_id == null ? null : String(r.replaces_id),
        reenteredOn:
          r.reentry_number == null
            ? null
            : todayAt(Date.parse(String(r.issued_at))),
      };
    },
  };
}

export type Issuing = ReturnType<typeof issuing>;
