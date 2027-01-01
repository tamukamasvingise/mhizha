// Ticket 13's events for the fast-check harness: Cancel and Write-off as the
// app does them. Each Cancel posts reverses dated the day it is made, and
// never erases anything.
//
// - An Invoice with money on it is Cancelled: its Write-offs are undone, the
//   Deposits and Credit applied to it go back to be held, money its Payments
//   put on it becomes Credit (the Payments stay), then its own entry is reversed.
// - A "Deposit applied" or "Credit applied" Receipt is Cancelled: only that
//   application is released.
// - A Refund is Cancelled: the money is held for the Customer again.
// - Money on an Invoice with a Write-off is refused until the Write-off is undone.
import {
  PAYMENT_METHODS,
  post,
  postings,
  reverse,
  type EntryLine,
} from "../core";
import type { HarnessEvent } from "../core/harness/harness";
import {
  entryMeta,
  invoiceBalance,
  Refused,
  replaceById,
  withHeld,
  type InvoiceRecord,
  type World,
} from "../core/harness/world";

const swap = (lines: EntryLine[]): EntryLine[] =>
  lines.map((l) => ({ ...l, side: l.side === "debit" ? "credit" : "debit" }));

function correction(world: World) {
  const { id, accountingDate, recordedAt } = entryMeta(world, "", "");
  return { id, accountingDate, recordedAt };
}

export const invoiceCancelledWithMoney: HarnessEvent = {
  name: "Invoice Cancelled with money applied and Write-offs",
  plan: (world, pick) => {
    const active = world.invoices.filter(
      (i) => i.active && i.kind === "invoice",
    );
    if (!active.length) return null;
    const invoice = pick.oneOf(active);
    const reason = pick.chance(95);
    return {
      describe: `cancel ${invoice.id}${reason ? "" : " with no reason"}`,
      run: (w) => {
        if (!reason) throw new Refused("a Cancel needs a reason");
        const inv = w.invoices.find((i) => i.id === invoice.id)!;
        let next: World = w;
        // Its Write-offs are undone.
        for (const wo of w.writeOffs.filter(
          (x) => x.active && x.invoiceId === inv.id,
        )) {
          next = {
            ...next,
            journal: reverse(next.journal, wo.entryId, correction(next)),
            writeOffs: replaceById(next.writeOffs, wo.id, { active: false }),
          };
        }
        // Deposits and Credit applied to it are held again.
        const held = inv.appliedHeld ?? { deposits: 0, credit: 0 };
        for (const [from, amount] of [
          ["deposit", held.deposits],
          ["credit", held.credit],
        ] as const) {
          if (amount === 0) continue;
          next = {
            ...next,
            journal: post(next.journal, {
              ...entryMeta(next, "receipt", `released-${inv.id}`),
              lines: swap(
                postings.applied({ customerId: inv.customerId, from, amount }),
              ),
            }),
          };
        }
        // Money its Payments put on it becomes Credit; the Payments stay.
        let fromPayments = 0;
        for (const pay of next.payments.filter(
          (p) => p.active && p.toInvoices.some((t) => t.invoiceId === inv.id),
        )) {
          const amount = pay.toInvoices
            .filter((t) => t.invoiceId === inv.id)
            .reduce((s, t) => s + t.amount, 0);
          const meta = entryMeta(next, "receipt", pay.id);
          next = {
            ...next,
            journal: post(next.journal, {
              ...meta,
              lines: postings.paidToCredit({
                customerId: inv.customerId,
                amount,
              }),
            }),
            payments: replaceById(next.payments, pay.id, {
              toInvoices: pay.toInvoices.filter((t) => t.invoiceId !== inv.id),
              toCredit: pay.toCredit + amount,
              laterEntryIds: [...(pay.laterEntryIds ?? []), meta.id],
            }),
          };
          fromPayments += amount;
        }
        if (fromPayments + held.deposits + held.credit !== inv.applied) {
          throw new Error(
            `${inv.id} has ${inv.applied} applied but ${fromPayments} from Payments and ${held.deposits + held.credit} from what was held`,
          );
        }
        const h = next.held[inv.customerId]!;
        return {
          ...next,
          journal: reverse(next.journal, inv.entryId, correction(next)),
          invoices: replaceById(next.invoices, inv.id, {
            active: false,
            applied: 0,
            writtenOff: 0,
            appliedHeld: { deposits: 0, credit: 0 },
          }),
          held: withHeld(next, inv.customerId, {
            deposits: h.deposits + held.deposits,
            credit: h.credit + held.credit + fromPayments,
          }),
        };
      },
    };
  },
};

export const appliedReceiptCancelled: HarnessEvent = {
  name: "Deposit applied or Credit applied Receipt Cancelled",
  plan: (world, pick) => {
    const withHeldApplied = world.invoices.filter(
      (i) =>
        i.active &&
        (i.appliedHeld?.deposits ?? 0) + (i.appliedHeld?.credit ?? 0) > 0,
    );
    if (!withHeldApplied.length) return null;
    const invoice = pick.oneOf(withHeldApplied);
    const from = pick.oneOf(["deposit", "credit"] as const);
    const share = pick.int(1, 100);
    return {
      describe: `cancel a ${from} applied Receipt on ${invoice.id} (${share}%)`,
      run: (w) => {
        const inv = w.invoices.find((i) => i.id === invoice.id)!;
        const h = inv.appliedHeld!;
        const was = from === "deposit" ? h.deposits : h.credit;
        if (was === 0) throw new Refused(`no ${from} applied on ${inv.id}`);
        const amount = Math.max(1, Math.floor((was * share) / 100));
        const journal = post(w.journal, {
          ...entryMeta(w, "receipt", `released-${inv.id}`),
          lines: swap(
            postings.applied({ customerId: inv.customerId, from, amount }),
          ),
        });
        const held = w.held[inv.customerId]!;
        return {
          ...w,
          journal,
          invoices: replaceById(w.invoices, inv.id, {
            applied: inv.applied - amount,
            appliedHeld:
              from === "deposit"
                ? { ...h, deposits: h.deposits - amount }
                : { ...h, credit: h.credit - amount },
          }),
          held: withHeld(
            w,
            inv.customerId,
            from === "deposit"
              ? { deposits: held.deposits + amount }
              : { credit: held.credit + amount },
          ),
        };
      },
    };
  },
};

export const refundCancelled: HarnessEvent = {
  name: "Refund Cancelled",
  plan: (world, pick) => {
    const active = world.refunds.filter((r) => r.active);
    if (!active.length) return null;
    const refund = pick.oneOf(active);
    return {
      describe: `cancel ${refund.id}`,
      run: (w) => {
        const held = w.held[refund.customerId]!;
        return {
          ...w,
          journal: reverse(w.journal, refund.entryId, correction(w)),
          refunds: replaceById(w.refunds, refund.id, { active: false }),
          held: withHeld(
            w,
            refund.customerId,
            refund.from === "deposit"
              ? { deposits: held.deposits + refund.amount }
              : { credit: held.credit + refund.amount },
          ),
        };
      },
    };
  },
};

export const paymentOnWrittenOff: HarnessEvent = {
  name: "Payment on an Invoice with a Write-off",
  plan: (world, pick) => {
    const written = world.writeOffs.filter((x) => x.active);
    if (!written.length) return null;
    const wo = pick.oneOf(written);
    const undoFirst = pick.chance(60);
    const method = pick.oneOf(PAYMENT_METHODS);
    const share = pick.int(1, 100);
    return {
      describe: `Payment of ${share}% of the Write-off on ${wo.invoiceId}${undoFirst ? ", undoing it first" : ""}`,
      run: (w) => {
        if (!undoFirst) throw new Refused("undo the Write-off first");
        const current = w.writeOffs.find((x) => x.id === wo.id)!;
        let next: World = {
          ...w,
          journal: reverse(w.journal, current.entryId, correction(w)),
          writeOffs: replaceById(w.writeOffs, current.id, { active: false }),
        };
        const before: InvoiceRecord = next.invoices.find(
          (i) => i.id === current.invoiceId,
        )!;
        const inv = {
          ...before,
          writtenOff: before.writtenOff - current.amount,
        };
        const amount = Math.max(
          1,
          Math.floor((invoiceBalance(inv) * share) / 100),
        );
        if (amount > invoiceBalance(inv))
          throw new Refused("more than is owed");
        const id = `pay${next.payments.length + 1}`;
        const meta = entryMeta(next, "receipt", id);
        next = {
          ...next,
          journal: post(next.journal, {
            ...meta,
            lines: postings.payment({
              customerId: inv.customerId,
              method,
              toInvoices: amount,
            }),
          }),
          invoices: replaceById(next.invoices, inv.id, {
            writtenOff: inv.writtenOff,
            applied: inv.applied + amount,
          }),
          payments: [
            ...next.payments,
            {
              id,
              customerId: inv.customerId,
              amount,
              toInvoices: [{ invoiceId: inv.id, amount }],
              toDeposits: 0,
              toCredit: 0,
              active: true,
              entryId: meta.id,
            },
          ],
        };
        return next;
      },
    };
  },
};

/** The events this ticket adds. */
export const correctionEvents: readonly HarnessEvent[] = [
  invoiceCancelledWithMoney,
  appliedReceiptCancelled,
  refundCancelled,
  paymentOnWrittenOff,
];
