// Check and issue's More details (spec: Fields per form): the optional terms of
// a Quotation or an Invoice sit behind the row. Plain TypeScript, free of React.
import { daysBetween, shortDate } from "../dates";
import { summaryOf, type DetailGroup } from "../ui/detailsSummary";

/** "Valid 14 days": how long a Quotation holds, counted from its issue date. */
export function validFor(issueDay: string, validUntil: string): string {
  const n = daysBetween(issueDay, validUntil);
  if (n <= 0) return "Valid until the issue date";
  return n === 1 ? "Valid 1 day" : `Valid ${n} days`;
}

/** A Quotation's terms: Valid until (only when changed), Deposit asked, Lead time, Discount. */
export function quotationMoreDetails(t: {
  issueDay: string;
  /** Empty while it is the issue date plus the Business's days. */
  validUntil: string | null;
  depositAsked: string;
  leadTime: string;
  discount: string;
}): DetailGroup[] {
  return [
    {
      name: "valid until",
      summary: t.validUntil ? validFor(t.issueDay, t.validUntil) : "",
      fields: [{ key: "validUntil", label: "Valid until" }],
    },
    {
      name: "Deposit asked",
      summary: summaryOf("Deposit asked US$", t.depositAsked),
      fields: [{ key: "depositAsked", label: "Deposit asked" }],
    },
    {
      name: "lead time",
      summary: summaryOf("Lead time: ", t.leadTime),
      fields: [{ key: "leadTime", label: "Lead time" }],
    },
    {
      name: "Discount",
      summary: t.discount,
      fields: [{ key: "discount", label: "Discount" }],
    },
  ];
}

/**
 * An Invoice's details: Due date (only when changed), Order No., Discount.
 * discount is null for an Invoice from a Quotation, whose Discount share stays open.
 */
export function invoiceMoreDetails(t: {
  dueDate: string | null;
  orderNo: string;
  discount: string | null;
}): DetailGroup[] {
  const groups: DetailGroup[] = [
    {
      name: "due date",
      summary: t.dueDate ? `Due ${shortDate(t.dueDate)}` : "",
      fields: [{ key: "dueDate", label: "Due date" }],
    },
    {
      name: "order No.",
      summary: summaryOf("Order No. ", t.orderNo),
      fields: [{ key: "orderNo", label: "Order No." }],
    },
  ];
  return t.discount === null
    ? groups
    : [
        ...groups,
        {
          name: "Discount",
          summary: t.discount,
          fields: [{ key: "discount", label: "Discount" }],
        },
      ];
}
