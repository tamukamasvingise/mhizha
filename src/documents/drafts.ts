// Drafts: started, changed and deleted freely, with no number. Includes the
// Drafts entered again after a Restore, and the number a Draft will get.
import {
  formatUsd,
  isAccountingDate,
  lineAmount,
  type Cents,
  type Discount,
} from "../core";
import type { Row } from "../db";
import { InputError } from "../core";
import { depositHeld } from "./deposits";
import { jobStepChoice } from "./jobStep";
import type { PriceItem } from "../prices/priceList";
import { todayAt } from "../dates";
import type { DocumentType } from "../numbers";
import {
  DETAILS_LOST,
  missingNumber,
  reentryProblems,
} from "../reentry/records";
import { discountOf, totalsOf, type Rows } from "./rows";
import type { Draft, LineInput } from "./types";

export function drafts(k: Rows) {
  const {
    db,
    clock,
    p,
    row,
    draftRow,
    lines,
    touch,
    jobProblem,
    docNumbers,
    statusOf,
    quotationRow,
    share,
  } = k;

  function reentryOf(r: Row): Draft["reentry"] {
    if (r.reentry_number == null) return null;
    const m = missingNumber(
      db,
      r.type as DocumentType,
      Number(r.reentry_number),
    );
    const printed =
      m?.printed ??
      docNumbers.printed(r.type as DocumentType, Number(r.reentry_number));
    return {
      number: Number(r.reentry_number),
      printed,
      issueDate: r.reentry_date == null ? null : String(r.reentry_date),
      from: m?.from ?? "",
      to: m?.to ?? "",
    };
  }

  const self = {
    /**
     * Enter again after a Restore: a new Draft Quotation or Invoice for a
     * Customer, set to a number issued after the Backup. It issues under that
     * number on the day it was first issued (setReentryDate).
     */
    newReentry(
      type: "INV" | "QUO",
      number: number,
      customerId: string,
    ): string {
      return db.transaction(() => {
        const problems = reentryProblems(db, type, number, null);
        if (problems.number) throw new InputError({ number: problems.number });
        if (
          db.get(
            "SELECT 1 AS x FROM document WHERE type = ? AND reentry_number = ? AND number IS NULL AND deleted_at IS NULL",
            [type, number],
          )
        )
          throw new InputError({
            number: `A Draft for ${missingNumber(db, type, number)!.printed} is started already.`,
          });
        p.customer(customerId);
        return db.insert("document", {
          type,
          customer_id: customerId,
          reentry_number: number,
        });
      });
    },

    /** The day a Document entered again was first issued: between the Backup and the Restore. */
    setReentryDate(id: string, date: string) {
      const r = draftRow(id);
      if (r.reentry_number == null)
        throw new Error("Only a Document entered again has a first issue date");
      const problems = reentryProblems(
        db,
        r.type as DocumentType,
        Number(r.reentry_number),
        date,
      );
      if (problems.issueDate || problems.number) throw new InputError(problems);
      touch(id, { reentry_date: date });
    },

    /** No copy survives: the Draft becomes one line, "Details lost after a Restore", at the real total. */
    detailsLost(id: string, total: Cents) {
      const r = draftRow(id);
      if (r.reentry_number == null)
        throw new Error(
          "Only a Document entered again can have its details lost",
        );
      if (!Number.isSafeInteger(total) || total <= 0)
        throw new InputError({
          total: "Enter the real total, more than US$0.00.",
        });
      db.transaction(() => {
        self.setLines(id, [
          {
            priceListItemId: null,
            description: DETAILS_LOST,
            unit: "",
            quantity: 1000,
            unitPrice: total,
          },
        ]);
        touch(id, { discount_kind: null, discount_value: null });
      });
    },

    /**
     * An Invoice entered again that was made from an Accepted Quotation of the
     * same Customer: its Job, lines and Discount share come from the
     * Quotation, as for invoiceFrom, so issuing it applies the Deposit held.
     */
    setQuotation(id: string, quotationId: string) {
      const r = draftRow(id);
      if (r.type !== "INV" || r.reentry_number == null)
        throw new Error(
          "Only an Invoice entered again can be set to a Quotation",
        );
      const q = quotationRow(quotationId);
      if (String(q.customer_id) !== String(r.customer_id))
        throw new InputError({
          quotation: `${String(q.printed_number)} is for another Customer.`,
        });
      if (statusOf(q, todayAt(clock())) !== "accepted")
        throw new InputError({
          quotation: `Mark ${String(q.printed_number)} Accepted first, then make the Invoice.`,
        });
      db.transaction(() => {
        touch(id, {
          quotation_id: quotationId,
          job_id: String(q.job_id),
          discount_kind: null,
          discount_value: null,
        });
        self.setLines(
          id,
          lines(quotationId).map((l) => ({
            priceListItemId: l.priceListItemId,
            description: l.description,
            unit: l.unit,
            quantity: l.quantity,
            unitPrice: l.unitPrice,
          })),
        );
        if (Number(q.discount_cents) > 0)
          touch(id, {
            discount_kind: "amount",
            discount_value: share(q, Number(q.subtotal)).suggested,
          });
      });
    },

    /** A Customer's Accepted Quotations (the latest version of each), oldest first: what an Invoice entered again may be from. */
    acceptedQuotations(
      customerId: string,
    ): { id: string; number: string; jobTitle: string; depositHeld: Cents }[] {
      const today = todayAt(clock());
      return db
        .all(
          `SELECT d.* FROM document d WHERE d.customer_id = ? AND d.type = 'QUO' AND d.number IS NOT NULL
           AND d.revision = (SELECT max(x.revision) FROM document x WHERE x.type = 'QUO' AND x.number = d.number)
           ORDER BY d.number`,
          [customerId],
        )
        .filter((r) => statusOf(r, today) === "accepted")
        .map((r) => ({
          id: String(r.id),
          number: String(r.printed_number),
          jobTitle: p.job(String(r.job_id)).title,
          depositHeld: depositHeld(db, String(r.id)),
        }));
    },

    /** A new Draft Invoice for a Customer. */
    newInvoice(customerId: string): string {
      p.customer(customerId);
      return db.insert("document", { type: "INV", customer_id: customerId });
    },

    /** A new Draft Quotation for a Customer. */
    newQuotation(customerId: string): string {
      p.customer(customerId);
      return db.insert("document", { type: "QUO", customer_id: customerId });
    },

    /**
     * Starts a Draft with what is already known filled in: the Customer, and
     * the Job given or else their one open Job. `jobId` is null when the User
     * still has to pick one.
     */
    startDraft(
      type: "INV" | "QUO",
      known: { customerId: string; jobId?: string },
    ): { id: string; jobId: string | null } {
      return db.transaction(() => {
        const id =
          type === "QUO"
            ? self.newQuotation(known.customerId)
            : self.newInvoice(known.customerId);
        if (known.jobId) self.setJob(id, known.jobId);
        else self.chooseOnlyJob(id);
        return { id, jobId: self.draft(id).jobId };
      });
    },

    /** Gives a Draft with no Job its Customer's one open Job. Returns whether it did; never for one entered again, whose Job is on the Customer's copy. */
    chooseOnlyJob(id: string): boolean {
      const r = draftRow(id);
      if (r.job_id != null || r.reentry_number != null) return false;
      const choice = jobStepChoice(p.jobs(String(r.customer_id)));
      if (choice.kind !== "one") return false;
      self.setJob(id, choice.jobId);
      return true;
    },

    draft(id: string): Draft {
      const r = draftRow(id);
      const ls = lines(id);
      const discount = discountOf(r);
      return {
        id,
        type: r.type as DocumentType,
        customerId: String(r.customer_id),
        jobId: r.job_id == null ? null : String(r.job_id),
        lines: ls,
        discount,
        orderNo: String(r.order_no),
        dueDate: r.due_date == null ? null : String(r.due_date),
        validUntil: r.valid_until == null ? null : String(r.valid_until),
        depositAsked: r.deposit_asked == null ? null : Number(r.deposit_asked),
        leadTime: String(r.lead_time),
        revisesId: r.revises_id == null ? null : String(r.revises_id),
        quotationId: r.quotation_id == null ? null : String(r.quotation_id),
        replacesId: r.replaces_id == null ? null : String(r.replaces_id),
        reentry: reentryOf(r),
        totals: totalsOf(ls, discount),
      };
    },

    /** Changes who the Draft is for; a Job of the old Customer is dropped. */
    setCustomer(id: string, customerId: string) {
      const r = draftRow(id);
      if (r.revises_id != null || r.quotation_id != null)
        throw new InputError({
          customer: "This Draft is for the Customer of its Quotation.",
        });
      p.customer(customerId);
      const keepJob =
        r.job_id != null && jobProblem(customerId, String(r.job_id)) === null;
      touch(id, {
        customer_id: customerId,
        job_id: keepJob ? String(r.job_id) : null,
      });
    },

    setJob(id: string, jobId: string) {
      const r = draftRow(id);
      const problem = jobProblem(String(r.customer_id), jobId);
      if (problem) throw new InputError({ job: problem });
      touch(id, { job_id: jobId });
    },

    /** A line filled in from a Price list item: its name, unit and price, quantity 1. */
    lineFromPriceItem(item: PriceItem): LineInput {
      return {
        priceListItemId: item.id,
        description: item.name,
        unit: item.unit,
        quantity: 1000,
        unitPrice: item.unitPrice,
      };
    },

    /** Replaces the Draft's lines, in order. Lines left out keep a deleted marker. */
    setLines(id: string, input: readonly LineInput[]) {
      draftRow(id);
      if (input.some((l) => l.description.trim() === ""))
        throw new InputError({ lines: "Every line needs a description." });
      for (const l of input) lineAmount(l.quantity, l.unitPrice);
      if (input.some((l) => l.quantity <= 0))
        throw new InputError({
          lines: "Every line needs a quantity above zero.",
        });
      const r = row(id);
      // An Invoice from a Quotation keeps the share of its Discount the app
      // filled in in step with its lines, until the User changes the share.
      const q = r.quotation_id == null ? null : row(String(r.quotation_id));
      const followShare =
        q !== null &&
        Number(q.discount_cents) > 0 &&
        (r.discount_kind == null ||
          (r.discount_kind === "amount" &&
            Number(r.discount_value) ===
              share(q, totalsOf(lines(id), null).subtotal).suggested));
      db.transaction(() => {
        const before = new Set(lines(id).map((l) => l.id));
        input.forEach((l, i) => {
          const values = {
            position: i + 1,
            price_list_item_id: l.priceListItemId,
            description: l.description.trim(),
            unit: l.unit.trim(),
            quantity: l.quantity,
            unit_price: l.unitPrice,
            amount: lineAmount(l.quantity, l.unitPrice),
          };
          if (l.id && before.has(l.id)) {
            db.update("document_line", l.id, values);
            before.delete(l.id);
          } else db.insert("document_line", { document_id: id, ...values });
        });
        const gone = new Date(clock()).toISOString();
        for (const old of before)
          db.update("document_line", old, { deleted_at: gone });
        if (followShare) {
          const next = share(q!, totalsOf(input, null).subtotal).suggested;
          touch(id, { discount_kind: "amount", discount_value: next });
        } else touch(id);
      });
    },

    /** One Discount, as an amount or a percentage; null takes it off. Never above the Subtotal. */
    setDiscount(id: string, discount: Discount | null) {
      const r = draftRow(id);
      if (r.quotation_id != null) {
        // From a Quotation: an amount, its share of the Quotation's Discount.
        if (discount?.kind === "percent")
          throw new InputError({
            discount:
              "An Invoice from a Quotation takes a share of its Discount, in US$.",
          });
        const left = share(row(String(r.quotation_id)), 0).left;
        if (discount !== null && discount.cents > left)
          throw new InputError({
            discount: `At most ${formatUsd(left)} of the Quotation’s Discount is left.`,
          });
        discount = discount ?? { kind: "amount", cents: 0 };
      }
      const totals = totalsOf(lines(id), discount);
      if (totals.error) throw new InputError({ discount: totals.error });
      touch(id, {
        discount_kind: discount?.kind ?? null,
        discount_value:
          discount === null
            ? null
            : discount.kind === "percent"
              ? discount.tenths
              : discount.cents,
      });
    },

    /** The due date (null: the issue date plus the Business's payment due days) and the Customer's Order No. */
    setDetails(
      id: string,
      details: { dueDate: string | null; orderNo: string },
    ) {
      draftRow(id);
      if (details.dueDate !== null && !isAccountingDate(details.dueDate))
        throw new InputError({ dueDate: "Pick the day it is due." });
      touch(id, {
        due_date: details.dueDate,
        order_no: details.orderNo.trim(),
      });
    },

    /** A Draft Quotation's terms: valid until (null: 30 days after issue), Deposit asked and lead time. */
    setTerms(
      id: string,
      terms: {
        validUntil: string | null;
        depositAsked: Cents | null;
        leadTime: string;
      },
    ) {
      const r = draftRow(id);
      if (r.type !== "QUO") throw new Error("Only a Quotation has terms");
      const today = todayAt(clock());
      if (terms.validUntil !== null && !isAccountingDate(terms.validUntil))
        throw new InputError({
          validUntil: "Pick the last day the prices hold.",
        });
      if (terms.validUntil !== null && terms.validUntil < today)
        throw new InputError({
          validUntil: "Valid until is before today. Pick today or a later day.",
        });
      if (
        terms.depositAsked !== null &&
        (!Number.isSafeInteger(terms.depositAsked) || terms.depositAsked <= 0)
      )
        throw new InputError({
          depositAsked:
            "Enter the Deposit in US$, above zero, or leave it empty.",
        });
      touch(id, {
        valid_until: terms.validUntil,
        deposit_asked: terms.depositAsked,
        lead_time: terms.leadTime.trim(),
      });
    },

    /** Deletes a Draft: it leaves a marker and goes from every list. Issued Documents are never deleted. */
    deleteDraft(id: string) {
      draftRow(id);
      touch(id, { deleted_at: new Date(clock()).toISOString() });
    },

    /**
     * Deletes a Draft the User left with nothing in it but its Customer and Job,
     * as deleteDraft. A Draft with a line or a detail stays, and so does one made
     * from another Document or entered again. Anything else is left alone.
     */
    deleteIfEmpty(id: string) {
      const empty = db.get(
        `SELECT 1 AS x FROM document d WHERE d.id = ? AND d.number IS NULL AND d.deleted_at IS NULL
         AND d.revises_id IS NULL AND d.quotation_id IS NULL AND d.replaces_id IS NULL AND d.reentry_number IS NULL
         AND d.discount_kind IS NULL AND d.order_no = '' AND d.due_date IS NULL
         AND d.valid_until IS NULL AND d.deposit_asked IS NULL AND d.lead_time = ''
         AND NOT EXISTS (SELECT 1 FROM document_line l WHERE l.document_id = d.id AND l.deleted_at IS NULL)`,
        [id],
      );
      if (empty) self.deleteDraft(id);
    },

    /** The number this Draft gets when issued: a Revision keeps its Quotation's number with the next Rev. */
    numberFor(id: string): string {
      const r = draftRow(id);
      if (r.reentry_number != null) return reentryOf(r)!.printed;
      if (r.revises_id == null) return self.nextNumber(r.type as DocumentType);
      const o = row(String(r.revises_id));
      return `${String(o.printed_number).replace(/ Rev \d+$/, "")} Rev ${Number(o.revision) + 1}`;
    },

    /** How a number of this type prints: "INV-0045". */
    printedNumber(type: DocumentType, n: number): string {
      return docNumbers.printed(type, n);
    },

    /** The number the next Document of this type gets. */
    nextNumber(type: DocumentType): string {
      return docNumbers.printed(type, docNumbers.next(type));
    },
  };
  return self;
}

export type Drafts = ReturnType<typeof drafts>;
