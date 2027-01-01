// What a Document prints, its CANCELLED stamp, and the PDF made for it.
import { formatUsd, sumInWords, type Cents } from "../core";
import { signerFor, type FrozenCopy } from "../pdf/frozen";
import { addressLine, noAddress, phoneText } from "../people";
import type {
  CancelledMark,
  InvoicePrint,
  QuotationTerms,
} from "../pdf/invoice";
import { addDays, daysBetween, shortDate, todayAt } from "../dates";
import {
  businessDetails,
  emptyBusiness,
  paymentDueDays,
  quotationValidDays,
} from "../setup/store";
import { signer } from "../setup/user";
import { depositsAppliedTo } from "./deposits";
import type { Rows } from "./rows";
import type { Drafts } from "./drafts";
import type { Issuing } from "./issuing";
import type { Issued } from "./types";

type PrintedNumbers = Pick<
  InvoicePrint,
  | "number"
  | "issueDate"
  | "dueDate"
  | "orderNo"
  | "lines"
  | "subtotal"
  | "discount"
  | "discountKind"
  | "total"
  | "sumInWords"
>;

function printOf(
  f: FrozenCopy,
  n: PrintedNumbers,
  more: {
    quotationRef?: string;
    quotation?: QuotationTerms;
    depositsApplied?: InvoicePrint["depositsApplied"];
  } = {},
): InvoicePrint {
  return {
    ...n,
    depositsApplied: more.depositsApplied ?? [],
    quotationRef: more.quotationRef ?? "",
    ...(more.quotation ? { quotation: more.quotation } : {}),
    business: f.business,
    customer: {
      name: f.customer.name,
      address: addressLine(f.customer.address, f.business.address.country),
      phones: f.customer.phones.map(phoneText),
      email: f.customer.email,
    },
    site: {
      nameAndAddress: [
        f.site.name,
        addressLine(f.site.address, f.business.address.country),
      ]
        .filter(Boolean)
        .join(", "),
      contact: [f.site.contactName, f.site.contactPhone]
        .filter(Boolean)
        .join(", "),
    },
    job: f.job.title,
    signedBy: f.signer ?? null,
  };
}

export function print(k: Rows, drafts: Drafts, issuing: Issuing) {
  const { db, clock, row, jobProblem, frozenCopy, lastEvent, customerPart } = k;

  function quotationTerms(r: {
    revision: number;
    revisesId: string | null;
    issueDate: string;
    validUntil: string;
    depositAsked: Cents | null;
    leadTime: string;
  }): QuotationTerms {
    const before = r.revisesId ? row(r.revisesId) : null;
    const span = daysBetween(r.issueDate, r.validUntil);
    return {
      revisionLine: before
        ? `Revision ${r.revision} · replaces Rev ${Number(before.revision)} of ${shortDate(String(before.issue_date))}`
        : "",
      validity: `${span} ${span === 1 ? "day" : "days"}, until ${shortDate(r.validUntil)}`,
      validUntil: r.validUntil,
      deposit: r.depositAsked
        ? `${formatUsd(r.depositAsked)} on acceptance`
        : "",
      leadTime: r.leadTime,
    };
  }

  /** What the CANCELLED stamp says, or null when the Document is not Cancelled. */
  function cancelMark(id: string, inv: Issued): CancelledMark | null {
    if (inv.type === "QUO") {
      const e = lastEvent(id);
      return e && e.kind === "cancelled"
        ? {
            date: String(e.event_date),
            reason: String(e.reason),
            replacedBy: null,
          }
        : null;
    }
    return inv.cancelled
      ? {
          date: inv.cancelled.date,
          reason: inv.cancelled.reason,
          replacedBy: inv.cancelled.replacedBy,
        }
      : null;
  }

  return {
    /**
     * What the Invoice prints. An Issued one prints its frozen copy; a Draft
     * prints as it stands now, with no number, dated today. `asCancelled`
     * gives the CANCELLED copy of a Cancelled one: as it was, with the stamp.
     */
    printable(id: string, { asCancelled = false } = {}): InvoicePrint {
      const r = row(id);
      const quotationRef =
        r.quotation_id == null
          ? ""
          : String(row(String(r.quotation_id)).printed_number);
      if (r.number != null) {
        const inv = issuing.issued(id);
        const quotation =
          inv.type === "QUO"
            ? quotationTerms({ ...inv, validUntil: inv.validUntil! })
            : undefined;
        const mark = asCancelled ? cancelMark(id, inv) : null;
        const releasedSince =
          mark && inv.cancelled
            ? String(
                db.get(
                  "SELECT created_at FROM cancellation WHERE document_id = ?",
                  [id],
                )!.created_at,
              )
            : undefined;
        const printed = printOf(
          signerFor(db, inv.frozen),
          {
            number: inv.number,
            issueDate: inv.issueDate,
            dueDate: inv.dueDate,
            orderNo: inv.orderNo,
            lines: inv.lines,
            subtotal: inv.subtotal,
            discount: inv.discount,
            discountKind: inv.discountKind,
            total: inv.total,
            sumInWords: inv.sumInWords,
          },
          {
            quotationRef,
            quotation,
            depositsApplied:
              inv.type === "INV"
                ? depositsAppliedTo(db, id, releasedSince).map((x) => ({
                    label: x.label,
                    amount: x.amount,
                  }))
                : [],
          },
        );
        const withReentry = inv.reenteredOn
          ? { ...printed, reentered: inv.reenteredOn }
          : printed;
        return mark ? { ...withReentry, cancelled: mark } : withReentry;
      }
      const draft = drafts.draft(id);
      const today = todayAt(clock());
      const frozen = (draft.jobId &&
      jobProblem(draft.customerId, draft.jobId) === null
        ? frozenCopy(draft.customerId, draft.jobId, today)
        : null) ?? {
        business:
          businessDetails(db, today) ?? businessDetails(db) ?? emptyBusiness(),
        ...customerPart(draft.customerId),
        site: {
          name: "",
          address: noAddress,
          contactName: "",
          contactPhone: "",
        },
        job: { title: "" },
        signer: signer(db),
      };
      return printOf(
        frozen,
        {
          number: null,
          issueDate: today,
          dueDate: draft.dueDate ?? addDays(today, paymentDueDays(db)),
          orderNo: draft.orderNo,
          lines: draft.lines,
          subtotal: draft.totals.subtotal,
          discount: draft.totals.error ? 0 : draft.totals.discount,
          discountKind: draft.totals.error ? null : draft.discount,
          total: draft.totals.total,
          sumInWords:
            draft.totals.total > 0
              ? sumInWords(draft.totals.total)
              : "Zero US dollars only",
        },
        {
          quotationRef,
          quotation:
            draft.type === "QUO"
              ? quotationTerms({
                  revision: draft.revisesId
                    ? Number(row(draft.revisesId).revision) + 1
                    : 1,
                  revisesId: draft.revisesId,
                  issueDate: today,
                  validUntil:
                    draft.validUntil ?? addDays(today, quotationValidDays(db)),
                  depositAsked: draft.depositAsked,
                  leadTime: draft.leadTime,
                })
              : undefined,
        },
      );
    },

    /** What the CANCELLED stamp of an Issued Document says, or null when it is not Cancelled. */
    cancelMark(id: string): CancelledMark | null {
      return cancelMark(id, issuing.issued(id));
    },

    /** Records the PDF made for an Issued Document. It is set once and never replaced. */
    setPdf(id: string, fileId: string) {
      const r = row(id);
      if (r.number == null)
        throw new Error("A Draft has no PDF; it is previewed only.");
      if (r.pdf_file_id != null)
        throw new Error(`Document ${id} already has its PDF`);
      db.update("document", id, { pdf_file_id: fileId });
    },
  };
}
