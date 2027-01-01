// The large sample of invented records (ticket 08): many Customers, each with
// Documents in every status, spread over months. Used to time the busy screens
// on Node (`pnpm sample-db --large`) and in the `.test` app on the emulator,
// and by the tests to check every status the Documents list works out.
// Plain TypeScript over `Db`: no Node or React. Never client data.
import type { Db } from "../db";
import { documents } from "../documents";
import { corrections } from "../corrections";
import { todayAt } from "../dates";
import { payments } from "../payments";
import { noAddress, people } from "../people";
import {
  emptyBusiness,
  saveBusinessDetails,
  saveFile,
  startNew,
} from "../setup/store";
import { saveUser } from "../setup/user";

const DAY = 24 * 60 * 60 * 1000;
export const LARGE_START = Date.UTC(2026, 0, 5, 8, 0, 0);

export type LargeSize = { customers: number };
/** About 10 Documents per Customer: 2,000 Documents. */
export const LARGE: LargeSize = { customers: 200 };

const labour = {
  priceListItemId: null,
  description: "Labour",
  unit: "day",
  quantity: 2000,
  unitPrice: 4500,
};
const pipe = {
  priceListItemId: null,
  description: "Copper pipe 15 mm",
  unit: "m",
  quantity: 12500,
  unitPrice: 320,
};

/**
 * Fills new records at `db` with the large sample. `time.now` is moved on as it
 * goes, over 180 days; it ends on the day of the last records, the sample's today.
 */
export function fillLarge(
  db: Db,
  time: { now: number },
  size: LargeSize = LARGE,
): void {
  // One save for all of it: thousands of saves each written to disk take minutes on a phone.
  db.transaction(() => fill(db, time, size));
}

function fill(db: Db, time: { now: number }, size: LargeSize): void {
  const clock = () => time.now;
  const date = () => todayAt(time.now);
  time.now = LARGE_START;
  startNew(db, date());
  saveBusinessDetails(
    db,
    {
      ...emptyBusiness(),
      name: "Sample Building Services",
      phones: [{ number: "077 000 0000", tag: "" }],
    },
    date(),
  );
  const sig = saveFile(db, {
    kind: "signature",
    path: "files/signature-sample.svg",
    checksum: "ab12",
    size: 512,
  });
  saveUser(db, {
    name: "Sample Owner",
    phones: [{ number: "077 000 0000", tag: "" }],
    position: "Director",
    signatureFileId: sig,
  });

  const p = people(db, date);
  const d = documents(db, clock);
  const pay = payments(db, clock);
  const fix = corrections(db, clock);
  const step = (180 * DAY) / size.customers;
  /** Issues a Draft; its id stays the same. */
  const issue = (id: string, options?: Parameters<typeof d.issue>[1]) => (
    d.issue(id, options),
    id
  );

  for (let i = 0; i < size.customers; i++) {
    if (i > 0) time.now += step;
    const n = String(i + 1).padStart(4, "0");
    const customer = p.addCustomer({
      kind: "person",
      name: `Sample Customer ${n}`,
      phones: [{ number: `077 ${n.slice(0, 3)} ${n}`, tag: "" }],
      whatsapp: "",
      email: "",
      address: noAddress,
      taxNumber: "",
      firstSiteName: "Home",
      note: "",
    });
    const job = p.addJob(customer, {
      title: `Job ${n}`,
      siteId: p.sites(customer)[0]!.id,
    });
    const invoice = (lines = [labour, pipe]) => {
      const id = d.newInvoice(customer);
      d.setJob(id, job);
      d.setLines(id, lines);
      return id;
    };
    const quotation = (validUntil: string | null = null) => {
      const id = d.newQuotation(customer);
      d.setJob(id, job);
      d.setLines(id, [labour, pipe]);
      d.setDiscount(id, { kind: "amount", cents: 500 });
      if (validUntil)
        d.setTerms(id, { validUntil, depositAsked: null, leadTime: "" });
      return id;
    };
    const money = (
      amount: number,
      parts: { invoiceId: string; amount: number }[],
      toCredit = 0,
    ) =>
      pay.record({
        customerId: customer,
        amount,
        dateReceived: date(),
        method: "cash",
        otherDescription: "",
        parts,
        separate: false,
        toCredit,
      });

    // Paid, part-paid, unpaid (overdue by the end), written off and cancelled Invoices.
    const paid = issue(invoice());
    money(d.issued(paid).total, [
      { invoiceId: paid, amount: d.issued(paid).total },
    ]);
    const part = issue(invoice());
    money(5000, [{ invoiceId: part, amount: 5000 }]);
    issue(invoice([labour]));
    if (i % 4 === 0) fix.writeOff(issue(invoice([pipe])), "Moved away");
    if (i % 5 === 0) fix.cancel(issue(invoice([pipe])), "Wrong amount");
    // Credit, and a Refund of part of it.
    if (i % 6 === 0) {
      const small = issue(invoice([pipe]));
      money(
        d.issued(small).total + 3000,
        [{ invoiceId: small, amount: d.issued(small).total }],
        3000,
      );
      pay.refund({
        customerId: customer,
        from: { kind: "credit" },
        amount: 1000,
        date: date(),
        method: "cash",
        otherDescription: "",
        reason: "Asked for it back",
      });
      issue(invoice([pipe]), { credit: 1000 });
    }

    // Quotations: accepted, declined, cancelled, revised, waiting, and one that will expire.
    const accepted = issue(quotation());
    d.accept(accepted, date());
    if (i % 3 === 0) issue(d.invoiceFrom(accepted));
    if (i % 3 === 1) d.decline(issue(quotation()), date());
    if (i % 7 === 0)
      d.cancelQuotation(issue(quotation()), "Customer changed plans");
    if (i % 4 === 1) issue(d.revise(issue(quotation())));
    issue(quotation());

    // Drafts, now and then.
    if (i % 10 === 0) invoice();
    if (i % 15 === 0) quotation();
  }
}
