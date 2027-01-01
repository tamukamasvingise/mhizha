// Home (spec section 3): the "Customers owe you" figure, the notices and the
// "Needs you" list: what the User should act on now, each opening the Customer
// or Document to act on. Worked out from the records, and kept between visits
// until the records change or the day moves on. The Backup reminder (spec
// section 11) comes last, opening the Back up screen.
import { formatUsd, type Cents } from "../core";
import type { Db } from "../db";
import { shortDate, todayAt } from "../dates";
import { documents } from "../documents";
import { totalOwed } from "../ledger";
import { appliedTo } from "../ledger/allocations";
import { writtenOff } from "../ledger/corrections";
import { money, type VatThreshold } from "../money";
import { backupReminder } from "../reminders";
import { review, type ReviewCard } from "../review";
import { setupCard, type CardItem } from "../setup/finishing";
import { updateBanner } from "../updates/updates";

/** Everything Home shows that comes from the records. */
export type HomeView = {
  /** "Customers owe you". */
  owed: Cents;
  needsYou: NeedsYouItem[];
  /** Whether there is any Document yet; until there is, Home says what to do first. */
  anyDocument: boolean;
  setupCard: { show: boolean; items: CardItem[] };
  vat: VatThreshold;
  /** The Open review card, or null. */
  review: ReviewCard | null;
  /** A newer version to offer, or null. */
  update: string | null;
};

const kept = new WeakMap<Db, { key: string; view: HomeView }>();

/**
 * What Home shows. Coming back to Home reads nothing again until the records
 * change or the day moves on. Each fresh read also finishes the Review once
 * nothing is left and posts the hidden adjustments due. `current` is this
 * app's version, for the update banner.
 */
export function homeView(
  db: Db,
  clock: () => number,
  current: string,
): HomeView {
  const today = todayAt(clock());
  const was = kept.get(db);
  if (was && was.key === `${db.changeMark()}|${today}`) return was.view;
  // The sweep may save, so the mark is read after it.
  const card = review(db, clock).sweep();
  const view: HomeView = {
    owed: totalOwed(db),
    needsYou: needsYou(db, clock),
    anyDocument: documents(db, clock).list().length > 0,
    setupCard: setupCard(db),
    vat: money(db, clock).vat(),
    review: card,
    update: updateBanner(db, current),
  };
  kept.set(db, { key: `${db.changeMark()}|${today}`, view });
  return view;
}

export type NeedsYouItem = {
  /** Stable for the same thing, for list keys. */
  key: string;
  title: string;
  detail: string;
  opens:
    | { screen: "customer"; id: string }
    | { screen: "document"; id: string }
    | { screen: "backup" };
  /** Shown with the red overdue cue. */
  overdue: boolean;
  /** The one main action on the row, the same as on the record's own screen. */
  action: NeedsYouAction;
};

/**
 * A row's main action: Mark follow-up done on a follow-up, Record Payment on an
 * overdue Invoice, Make a Revision (or go on with the Draft one) on an expired
 * Quotation, Share PDF on one still waiting for an answer, and Back up.
 */
export type NeedsYouAction =
  | { kind: "follow-up-done"; label: string; customerId: string }
  | {
      kind: "record-payment";
      label: string;
      customerId: string;
      invoiceId: string;
    }
  | { kind: "revise"; label: string; id: string }
  | { kind: "share-pdf"; label: string; id: string }
  | { kind: "backup"; label: string };

/** Follow-ups due, then overdue Invoices, then Quotations expired with no answer, then Quotations waiting for one, then Make a Backup. */
export function needsYou(db: Db, clock: () => number): NeedsYouItem[] {
  const today = todayAt(clock());
  const docs = documents(db, clock);

  const followUps = db
    .all(
      `SELECT c.id, c.name, f.due_date FROM follow_up f JOIN customer c ON c.id = f.customer_id
       WHERE f.done_at IS NULL AND f.due_date <= ? AND c.archived_at IS NULL ORDER BY f.due_date, c.name`,
      [today],
    )
    .map((r): NeedsYouItem => ({
      key: `follow-up-${String(r.id)}`,
      title: `Follow up ${String(r.name)}`,
      detail:
        r.due_date === today
          ? "Due today"
          : `Due ${shortDate(String(r.due_date))}`,
      opens: { screen: "customer", id: String(r.id) },
      overdue: false,
      action: {
        kind: "follow-up-done",
        label: "Mark follow-up done",
        customerId: String(r.id),
      },
    }));

  const overdue = docs
    .list({ filter: "invoices" })
    .filter((x) => x.status === "overdue")
    .map((x) => {
      const inv = docs.issued(x.id);
      return { x, due: inv.dueDate, customerId: inv.customerId };
    })
    .sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : 0))
    .map(({ x, due, customerId }): NeedsYouItem => {
      const owed = x.total - appliedTo(db, x.id) - writtenOff(db, x.id);
      return {
        key: `overdue-${x.id}`,
        title: `${x.title} is overdue`,
        detail: `${x.customerName} owes ${formatUsd(owed)}. Due ${shortDate(due)}`,
        opens: { screen: "document", id: x.id },
        overdue: true,
        action: {
          kind: "record-payment",
          label: "Record Payment",
          customerId,
          invoiceId: x.id,
        },
      };
    });

  const quotations = docs
    .list({ filter: "quotations" })
    .filter((x) => x.status === "expired" || x.status === "issued");
  const quotation = (expired: boolean) =>
    quotations
      .filter((x) => (x.status === "expired") === expired)
      .map((x) => ({ x, until: docs.issued(x.id).validUntil ?? "" }))
      .sort((a, b) => (a.until < b.until ? -1 : a.until > b.until ? 1 : 0))
      .map(({ x, until }): NeedsYouItem => ({
        key: `quotation-${x.id}`,
        title: expired
          ? `${x.title} has expired`
          : `${x.title} is waiting for an answer`,
        detail: expired
          ? `${x.customerName}, with no answer. Valid until ${shortDate(until)}`
          : `${x.customerName}. Valid until ${shortDate(until)}`,
        opens: { screen: "document", id: x.id },
        overdue: false,
        action: expired
          ? {
              kind: "revise",
              label: docs.quotation(x.id).draftRevisionId
                ? "Go on with the Draft Revision"
                : "Make a Revision",
              id: x.id,
            }
          : { kind: "share-pdf", label: "Share PDF", id: x.id },
      }));

  const reminder = backupReminder(db, clock);
  const backup: NeedsYouItem[] = reminder.due
    ? [
        {
          key: "backup",
          title: "Make a Backup",
          detail: reminder.lastBackup
            ? `Your records changed since your last Backup on ${shortDate(reminder.lastBackup)}`
            : "Your records changed and you have no Backup yet",
          opens: { screen: "backup" },
          overdue: false,
          action: { kind: "backup", label: "Back up" },
        },
      ]
    : [];

  return [
    ...followUps,
    ...overdue,
    ...quotation(true),
    ...quotation(false),
    ...backup,
  ];
}
