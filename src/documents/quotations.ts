// A Quotation's life after issue: accepted, declined, taken back, cancelled,
// revised, and invoiced from.
import { InputError, isAccountingDate } from "../core";
import type { Row } from "../db";
import { depositHeld, moveDepositToCredit } from "./deposits";
import { longDate, todayAt } from "../dates";
import type { Rows } from "./rows";
import type { Drafts } from "./drafts";
import type { Issuing } from "./issuing";
import type { List } from "./list";
import type { FromQuotation, Quotation } from "./types";

export function quotations(
  k: Rows,
  drafts: Drafts,
  issuing: Issuing,
  list: List,
) {
  const {
    db,
    clock,
    row,
    lines,
    touch,
    lastEvent,
    laterRevision,
    statusOf,
    invoicesFrom,
    quotationRow,
    share,
  } = k;

  function refuseIfInvoiced(q: Row, doing: string) {
    const n = invoicesFrom(String(q.id)).length;
    if (n > 0)
      throw new InputError({
        quotation: `${String(q.printed_number)} has ${n === 1 ? "an Invoice" : `${n} Invoices`} from it, so it can't be ${doing} now.`,
      });
  }

  function event(
    q: Row,
    kind: "accepted" | "declined" | "undone" | "cancelled",
    date: string,
    reason = "",
  ) {
    db.insert("quotation_event", {
      document_id: String(q.id),
      kind,
      event_date: date,
      reason: reason.trim(),
    });
  }

  function answerDate(q: Row, date: string): string {
    const today = todayAt(clock());
    if (!isAccountingDate(date))
      throw new InputError({ date: "Pick the day." });
    if (date > today)
      throw new InputError({ date: "The day can’t be later than today." });
    if (date < String(q.issue_date))
      throw new InputError({
        date: `The day can’t be before the Quotation was issued, ${longDate(String(q.issue_date))}.`,
      });
    return date;
  }

  function copyLines(from: string, to: string) {
    lines(from).forEach((l, i) =>
      db.insert("document_line", {
        document_id: to,
        position: i + 1,
        price_list_item_id: l.priceListItemId,
        description: l.description,
        unit: l.unit,
        quantity: l.quantity,
        unit_price: l.unitPrice,
        amount: l.amount,
      }),
    );
  }

  const self = {
    /** An Issued Quotation: its status worked out, the User's answer, its Revisions and the Invoices from it. */
    quotation(id: string): Quotation {
      const r = quotationRow(id);
      const today = todayAt(clock());
      const { cancelled: _none, ...base } = issuing.issued(id);
      const e = lastEvent(id);
      const kind = e ? String(e.kind) : null;
      const later = laterRevision(r);
      const revisions = db
        .all(
          "SELECT * FROM document WHERE type = 'QUO' AND number = ? AND deleted_at IS NULL ORDER BY revision",
          [Number(r.number)],
        )
        .map((x) => ({
          id: String(x.id),
          number: String(x.printed_number),
          revision: Number(x.revision),
          issueDate: String(x.issue_date),
          status: statusOf(x, today),
        }));
      const draftRevision = db.get(
        `SELECT d.id FROM document d JOIN document o ON o.id = d.revises_id
         WHERE d.number IS NULL AND d.deleted_at IS NULL AND o.type = 'QUO' AND o.number = ?`,
        [Number(r.number)],
      );
      const invoices = list.list({ quotationId: id });
      const invoiced = invoicesFrom(id).reduce(
        (n, x) => n + Number(x.total),
        0,
      );
      return {
        ...base,
        validUntil: String(r.valid_until),
        status: statusOf(r, today),
        answer:
          kind === "accepted" || kind === "declined"
            ? { kind, date: String(e!.event_date) }
            : null,
        cancelled:
          kind === "cancelled"
            ? { date: String(e!.event_date), reason: String(e!.reason) }
            : null,
        revisions,
        supersededBy: later ? String(later.printed_number) : null,
        draftRevisionId: draftRevision ? String(draftRevision.id) : null,
        invoices,
        invoiced,
        remaining: base.total - invoiced,
        depositHeld: depositHeld(db, id),
      };
    },

    /** The warning to show before marking a Quotation Accepted on `date`, or null. Accepting after expiry is allowed. */
    acceptWarning(id: string, date: string): string | null {
      const r = quotationRow(id);
      const until = String(r.valid_until);
      return date > until
        ? `It expired on ${longDate(until)}. Check the prices still hold.`
        : null;
    },

    /** Marks the latest version Accepted on a day from its issue to today. A Declined one can become Accepted. */
    accept(id: string, date: string) {
      db.transaction(() => {
        const r = quotationRow(id);
        const status = statusOf(r, todayAt(clock()));
        if (status === "superseded" || status === "cancelled")
          throw new InputError({
            quotation:
              "Only the latest version of a Quotation that is not Cancelled can be accepted.",
          });
        if (status === "accepted")
          throw new InputError({
            quotation: `${String(r.printed_number)} is already accepted.`,
          });
        event(r, "accepted", answerDate(r, date));
      });
    },

    /** Marks it Declined on a day; refused while an Invoice comes from it. A Deposit on it moves to Credit first. */
    decline(id: string, date: string) {
      db.transaction(() => {
        const r = quotationRow(id);
        const status = statusOf(r, todayAt(clock()));
        if (
          status === "superseded" ||
          status === "cancelled" ||
          status === "declined"
        )
          throw new InputError({
            quotation: `${String(r.printed_number)} can't be declined now.`,
          });
        refuseIfInvoiced(r, "declined");
        const on = answerDate(r, date);
        moveDepositToCredit(db, id, clock(), todayAt(clock()));
        event(r, "declined", on);
      });
    },

    /** Takes back Accepted, so it is Issued again; refused while an Invoice comes from it. A Deposit on it moves to Credit first. */
    undoAccept(id: string) {
      db.transaction(() => {
        const r = quotationRow(id);
        if (statusOf(r, todayAt(clock())) !== "accepted")
          throw new InputError({
            quotation: `${String(r.printed_number)} is not accepted.`,
          });
        refuseIfInvoiced(r, "taken back");
        moveDepositToCredit(db, id, clock(), todayAt(clock()));
        event(r, "undone", todayAt(clock()));
      });
    },

    /** Cancels a Quotation issued by mistake, with a reason; it counts today and stays visible. A Deposit on it moves to Credit first. */
    cancelQuotation(id: string, reason: string) {
      db.transaction(() => {
        const r = quotationRow(id);
        const status = statusOf(r, todayAt(clock()));
        if (status === "superseded" || status === "cancelled")
          throw new InputError({
            quotation: `${String(r.printed_number)} can't be cancelled now.`,
          });
        if (reason.trim() === "")
          throw new InputError({ reason: "Say why it is cancelled." });
        refuseIfInvoiced(r, "cancelled");
        moveDepositToCredit(db, id, clock(), todayAt(clock()));
        event(r, "cancelled", todayAt(clock()), reason);
      });
    },

    /**
     * A Draft Revision of the latest version, copying its Job, lines, Discount,
     * Deposit asked and lead time; the one already started if there is one.
     * An Accepted Quotation can be revised only before an Invoice comes from it.
     */
    revise(id: string): string {
      return db.transaction(() => {
        const r = quotationRow(id);
        const status = statusOf(r, todayAt(clock()));
        if (status === "superseded" || status === "cancelled")
          throw new InputError({
            quotation:
              "Only the latest version of a Quotation that is not Cancelled can be revised.",
          });
        if (status === "accepted") refuseIfInvoiced(r, "revised");
        const started = self.quotation(id).draftRevisionId;
        if (started) return started;
        const draftId = db.insert("document", {
          type: "QUO",
          customer_id: String(r.customer_id),
          job_id: String(r.job_id),
          revises_id: id,
          discount_kind: r.discount_kind ?? null,
          discount_value: r.discount_value ?? null,
          deposit_asked: r.deposit_asked ?? null,
          lead_time: String(r.lead_time),
        });
        copyLines(id, draftId);
        return draftId;
      });
    },

    /**
     * A Draft Invoice from an Accepted Quotation: its Customer, Job and every
     * line, and its share of the Quotation's Discount. Refused, asking for it
     * to be accepted first, when it is not Accepted.
     */
    invoiceFrom(quotationId: string): string {
      return db.transaction(() => {
        const q = quotationRow(quotationId);
        if (statusOf(q, todayAt(clock())) !== "accepted")
          throw new InputError({
            accept: `Mark ${String(q.printed_number)} Accepted first, then make the Invoice.`,
          });
        const draftId = db.insert("document", {
          type: "INV",
          customer_id: String(q.customer_id),
          job_id: String(q.job_id),
          quotation_id: quotationId,
        });
        copyLines(quotationId, draftId);
        if (Number(q.discount_cents) > 0)
          touch(draftId, {
            discount_kind: "amount",
            discount_value: share(q, Number(q.subtotal)).suggested,
          });
        return draftId;
      });
    },

    /** For a Draft Invoice from a Quotation: the Quotation's Total, what was invoiced before and the Discount left. */
    fromQuotation(draftId: string): FromQuotation | null {
      const draft = drafts.draft(draftId);
      if (!draft.quotationId) return null;
      const q = row(draft.quotationId);
      const sh = share(q, draft.totals.subtotal);
      const total = Number(q.total);
      return {
        quotationId: draft.quotationId,
        number: String(q.printed_number),
        total,
        discount: Number(q.discount_cents),
        discountLeft: sh.left,
        suggestedShare: sh.suggested,
        invoicedBefore: sh.invoicedBefore,
        over: Math.max(0, sh.invoicedBefore + draft.totals.total - total),
        depositHeld: depositHeld(db, draft.quotationId),
      };
    },
  };
  return self;
}
