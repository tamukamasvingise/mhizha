// The shapes the documents module hands its callers.
import type {
  Cents,
  Discount,
  InvoiceStatus,
  QuotationStatus,
  Thousandths,
  Totals,
} from "../core";
import type { FrozenCopy } from "../pdf/frozen";
import type { Cancelled } from "../ledger/corrections";
import type { DocumentType } from "../numbers";

export type LineInput = {
  /** Kept when the line was edited, so the same record is changed. */
  id?: string;
  priceListItemId: string | null;
  description: string;
  unit: string;
  quantity: Thousandths;
  unitPrice: Cents;
};

export type Line = LineInput & { id: string; amount: Cents };

export type Draft = {
  id: string;
  type: DocumentType;
  customerId: string;
  jobId: string | null;
  lines: Line[];
  discount: Discount | null;
  orderNo: string;
  /** Empty means the issue date. */
  dueDate: string | null;
  /** A Quotation's valid-until date; empty means 30 days after the issue date. */
  validUntil: string | null;
  /** A Quotation's Deposit asked, in cents, if any. */
  depositAsked: Cents | null;
  /** A Quotation's lead time, in the User's words ("5 working days after the Deposit"). */
  leadTime: string;
  /** For a Revision: the Issued Quotation it replaces. */
  revisesId: string | null;
  /** For an Invoice from a Quotation: that Quotation. */
  quotationId: string | null;
  /** For a replacement made by Cancel and replace: the Cancelled Invoice. */
  replacesId: string | null;
  /** For a Document entered again after a Restore: its number, the day it was first issued (once entered), and the days it can be. */
  reentry: {
    number: number;
    printed: string;
    issueDate: string | null;
    from: string;
    to: string;
  } | null;
  /** Worked out from the lines; `error` says why the Discount does not fit. */
  totals: Totals & { error?: string };
};

export type Issued = {
  id: string;
  type: DocumentType;
  number: string;
  customerId: string;
  jobId: string;
  issuedAt: string;
  timeZone: string;
  issueDate: string;
  dueDate: string;
  orderNo: string;
  taxStatus: "not registered";
  lines: Line[];
  subtotal: Cents;
  discount: Cents;
  discountKind: Discount | null;
  total: Cents;
  sumInWords: string;
  frozen: FrozenCopy;
  status: InvoiceStatus;
  /** The money Applied to it: Payments, Deposits and Credit. */
  applied: Cents;
  /** The PDF made at issue; null until it is made. */
  pdfFileId: string | null;
  revision: number;
  revisesId: string | null;
  quotationId: string | null;
  validUntil: string | null;
  depositAsked: Cents | null;
  leadTime: string;
  /** What stands written off (an Invoice). */
  writtenOff: Cents;
  /** For a Cancelled Invoice, Receipt or Refund: when, why and what replaced it. A Quotation's Cancel is on `Quotation`. */
  cancelled: Cancelled | null;
  /** For a replacement made by Cancel and replace: the Cancelled Invoice. */
  replacesId: string | null;
  /** For a Document entered again after a Restore: the day it was entered again (its issue date is when it was first issued). */
  reenteredOn: string | null;
};

export type QuotationAnswer = { kind: "accepted" | "declined"; date: string };

/** An Issued Quotation with everything the User has recorded about it, and what was invoiced from it. */
export type Quotation = Omit<Issued, "status" | "validUntil" | "cancelled"> & {
  validUntil: string;
  status: QuotationStatus;
  answer: QuotationAnswer | null;
  cancelled: { date: string; reason: string } | null;
  /** Every Issued version under this number, Rev 1 first. */
  revisions: {
    id: string;
    number: string;
    revision: number;
    issueDate: string;
    status: QuotationStatus;
  }[];
  /** The later Revision that replaced this one. */
  supersededBy: string | null;
  /** A Revision of it not yet issued. */
  draftRevisionId: string | null;
  /** Invoices from it, Drafts included, as list rows. */
  invoices: ListItem[];
  /** Totals of the Issued Invoices from it. */
  invoiced: Cents;
  /** The Total less what was invoiced; below zero when the Invoices came to more. */
  remaining: Cents;
  /** The unused Deposit on it (on any of its versions). */
  depositHeld: Cents;
};

/** What a Draft Invoice from a Quotation is checked against. */
export type FromQuotation = {
  quotationId: string;
  number: string;
  total: Cents;
  /** The Quotation's Discount, and what of it earlier Invoices left. */
  discount: Cents;
  discountLeft: Cents;
  /** The share of the Discount the app fills in for this Draft's Subtotal. */
  suggestedShare: Cents;
  /** Totals of the Invoices issued from it before this one. */
  invoicedBefore: Cents;
  /** How much this Draft and the earlier Invoices come to above the Quotation's Total. */
  over: Cents;
  /** The unused Deposit on the Quotation, applied at issue up to the Invoice total. */
  depositHeld: Cents;
};

export type ListFilter =
  "all" | "drafts" | "quotations" | "invoices" | "receipts";

export type ListItem = {
  id: string;
  type: DocumentType;
  draft: boolean;
  /** "INV-0001", or "Draft Invoice". */
  title: string;
  customerName: string;
  jobTitle: string;
  /** The issue date; for a Draft, the day it was last changed. */
  date: string;
  total: Cents;
  /** Worked out: an Invoice's or Quotation's status; 'received' for a money Receipt, 'applied' for a "Deposit applied" or "Credit applied" one, 'refunded' for a Refund. */
  status:
    | InvoiceStatus
    | QuotationStatus
    | "draft"
    | "received"
    | "applied"
    | "refunded"
    | "lost";
  /** An Issued Invoice's money Applied so far, shown with its status (an Overdue Invoice may be part paid). */
  applied?: Cents;
};
