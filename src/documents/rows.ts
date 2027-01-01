// Reading and checking the document records, shared by the parts of the
// documents module (drafts, issuing, quotations, print, list).
import {
  documentTotals,
  MoneyError,
  quotationStatus,
  discountShare,
  type Cents,
  type Discount,
  type QuotationStatus,
} from "../core";
import type { Db, Row } from "../db";
import { InputError } from "../core";
import type { FrozenCopy } from "../pdf/frozen";
import { people } from "../people";
import { todayAt } from "../dates";
import { businessDetails } from "../setup/store";
import { numbers } from "../numbers";
import { signer } from "../setup/user";
import type { Draft, Line, LineInput } from "./types";

export const TAX_STATUS = "not registered";

export function discountOf(r: Row): Discount | null {
  if (r.discount_kind == null) return null;
  return r.discount_kind === "percent"
    ? { kind: "percent", tenths: Number(r.discount_value) }
    : { kind: "amount", cents: Number(r.discount_value) };
}

export function totalsOf(
  lines: readonly LineInput[],
  discount: Discount | null,
): Draft["totals"] {
  try {
    return documentTotals({ lines, discount: discount ?? undefined });
  } catch (e) {
    if (!(e instanceof MoneyError)) throw e;
    const plain = documentTotals({ lines });
    return { ...plain, error: e.message };
  }
}

export function lineOf(r: Row): Line {
  return {
    id: String(r.id),
    priceListItemId:
      r.price_list_item_id == null ? null : String(r.price_list_item_id),
    description: String(r.description),
    unit: String(r.unit),
    quantity: Number(r.quantity),
    unitPrice: Number(r.unit_price),
    amount: Number(r.amount),
  };
}

/** SQL for the kind of the latest thing recorded about the Quotation `d`. */
export const LAST_EVENT_KIND_SQL =
  "(SELECT e.kind FROM quotation_event e WHERE e.document_id = d.id ORDER BY e.rowid DESC LIMIT 1)";

/** SQL: 1 when an Issued Revision replaced the Quotation `d`. */
export const SUPERSEDED_SQL =
  "EXISTS (SELECT 1 FROM document l WHERE l.type = 'QUO' AND l.number = d.number AND l.revision > d.revision AND l.deleted_at IS NULL)";

/** A Quotation's status from its latest event's kind, whether a Revision replaced it, and its Valid until. */
export function quotationStatusFrom(
  kind: string | null,
  superseded: boolean,
  validUntil: string,
  today: string,
): QuotationStatus {
  return quotationStatus(
    {
      answer: kind === "accepted" || kind === "declined" ? kind : null,
      cancelled: kind === "cancelled",
      superseded,
      validUntil,
    },
    today,
  );
}

export function rows(db: Db, clock: () => number) {
  const p = people(db, () => todayAt(clock()));

  function row(id: string): Row {
    const r = db.get(
      "SELECT * FROM document WHERE id = ? AND deleted_at IS NULL",
      [id],
    );
    if (!r) throw new Error(`No document ${id}`);
    return r;
  }

  function draftRow(id: string): Row {
    const r = row(id);
    if (r.number != null)
      throw new InputError({
        document: "This Document is Issued, so it can no longer change.",
      });
    return r;
  }

  const lines = (id: string): Line[] =>
    db
      .all(
        "SELECT * FROM document_line WHERE document_id = ? AND deleted_at IS NULL ORDER BY position",
        [id],
      )
      .map(lineOf);

  const touch = (
    id: string,
    values: Record<string, string | number | null> = {},
  ) => db.update("document", id, values);

  function jobProblem(customerId: string, jobId: string): string | null {
    const j = db.get("SELECT customer_id FROM job WHERE id = ?", [jobId]);
    if (!j || String(j.customer_id) !== customerId)
      return "Pick one of this Customer’s Jobs.";
    return null;
  }

  const docNumbers = numbers(db);

  function frozenCopy(
    customerId: string,
    jobId: string,
    issueDate: string,
  ): FrozenCopy | null {
    const business = businessDetails(db, issueDate) ?? businessDetails(db);
    if (!business) return null;
    const j = p.job(jobId);
    const s = p.site(j.siteId);
    return {
      business,
      ...customerPart(customerId),
      site: {
        name: s.name,
        address: s.address,
        contactName: s.contactName,
        contactPhone: s.contactPhone,
      },
      job: { title: j.title },
      signer: signer(db),
    };
  }

  const issuedRow = (id: string): Row | undefined =>
    db.get(
      "SELECT * FROM document WHERE id = ? AND number IS NOT NULL AND deleted_at IS NULL",
      [id],
    );

  /** The latest thing the User recorded about an Issued Quotation. */
  function lastEvent(quotationId: string): Row | undefined {
    return db.get(
      "SELECT * FROM quotation_event WHERE document_id = ? ORDER BY rowid DESC LIMIT 1",
      [quotationId],
    );
  }

  /** The Issued Revision that replaced this one, if any. */
  const laterRevision = (r: Row): Row | undefined =>
    db.get(
      "SELECT * FROM document WHERE type = 'QUO' AND number = ? AND revision > ? AND deleted_at IS NULL ORDER BY revision LIMIT 1",
      [Number(r.number), Number(r.revision)],
    );

  function statusOf(r: Row, today: string): QuotationStatus {
    const e = lastEvent(String(r.id));
    return quotationStatusFrom(
      e ? String(e.kind) : null,
      laterRevision(r) !== undefined,
      String(r.valid_until),
      today,
    );
  }

  /** Issued Invoices from a Quotation that are not Cancelled, oldest first. */
  const invoicesFrom = (quotationId: string): Row[] =>
    db.all(
      `SELECT * FROM document WHERE type = 'INV' AND quotation_id = ? AND number IS NOT NULL AND deleted_at IS NULL
       AND id NOT IN (SELECT document_id FROM cancellation) ORDER BY issued_at, number`,
      [quotationId],
    );

  /** The Issued Quotation, refusing anything else. */
  function quotationRow(id: string): Row {
    const r = issuedRow(id);
    if (!r || r.type !== "QUO") throw new Error(`No Issued Quotation ${id}`);
    return r;
  }

  /** The share of a Quotation's Discount an Invoice with this Subtotal takes, and what of the Discount is left. */
  function share(q: Row, invoiceSubtotal: Cents) {
    const earlier = invoicesFrom(String(q.id));
    const subtotalBefore = earlier.reduce((n, r) => n + Number(r.subtotal), 0);
    const alreadyTaken = earlier.reduce(
      (n, r) => n + Number(r.discount_cents),
      0,
    );
    const discount = Number(q.discount_cents);
    const suggested = discountShare({
      discount,
      quotationSubtotal: Number(q.subtotal),
      invoiceSubtotal,
      subtotalBefore,
      alreadyTaken,
      last: subtotalBefore + invoiceSubtotal >= Number(q.subtotal),
    });
    return {
      suggested,
      left: Math.max(0, discount - alreadyTaken),
      invoicedBefore: earlier.reduce((n, r) => n + Number(r.total), 0),
    };
  }

  function customerPart(customerId: string): Pick<FrozenCopy, "customer"> {
    const c = p.customer(customerId);
    return {
      customer: {
        kind: c.kind,
        name: c.name,
        phones: c.phones,
        whatsapp: c.whatsapp,
        email: c.email,
        address: c.address,
        taxNumber: c.taxNumber,
      },
    };
  }

  return {
    db,
    clock,
    p,
    row,
    draftRow,
    lines,
    touch,
    jobProblem,
    docNumbers,
    frozenCopy,
    lastEvent,
    laterRevision,
    statusOf,
    invoicesFrom,
    quotationRow,
    share,
    customerPart,
  };
}

export type Rows = ReturnType<typeof rows>;
