// Home's "Needs you" list (spec section 3): what the User should act on now,
// each opening the Customer or Document to act on. Worked out from the
// records every time; nothing is stored. The Backup reminder (spec section 11)
// comes last, opening the Back up screen.
import { formatUsd } from '../core';
import type { Db } from '../db';
import { shortDate } from '../dates';
import { documents } from '../documents';
import { appliedTo } from '../payments';
import { writtenOff } from '../corrections/records';
import { todayAt } from '../setup/dates';
import { backupReminder } from '../reminders';

export type NeedsYouItem = {
  /** Stable for the same thing, for list keys. */
  key: string;
  title: string;
  detail: string;
  opens: { screen: 'customer'; id: string } | { screen: 'document'; id: string } | { screen: 'backup' };
  /** Shown with the red overdue cue. */
  overdue: boolean;
};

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
      detail: r.due_date === today ? 'Due today' : `Due ${shortDate(String(r.due_date))}`,
      opens: { screen: 'customer', id: String(r.id) },
      overdue: false,
    }));

  const overdue = docs
    .list({ filter: 'invoices' })
    .filter((x) => x.status === 'overdue')
    .map((x) => ({ x, due: docs.issued(x.id).dueDate }))
    .sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : 0))
    .map(({ x, due }): NeedsYouItem => {
      const owed = x.total - appliedTo(db, x.id) - writtenOff(db, x.id);
      return {
        key: `overdue-${x.id}`,
        title: `${x.title} is overdue`,
        detail: `${x.customerName} owes ${formatUsd(owed)}. Due ${shortDate(due)}`,
        opens: { screen: 'document', id: x.id },
        overdue: true,
      };
    });

  const quotations = docs.list({ filter: 'quotations' }).filter((x) => x.status === 'expired' || x.status === 'issued');
  const quotation = (expired: boolean) =>
    quotations
      .filter((x) => (x.status === 'expired') === expired)
      .map((x) => ({ x, until: docs.issued(x.id).validUntil ?? '' }))
      .sort((a, b) => (a.until < b.until ? -1 : a.until > b.until ? 1 : 0))
      .map(({ x, until }): NeedsYouItem => ({
        key: `quotation-${x.id}`,
        title: expired ? `${x.title} has expired` : `${x.title} is waiting for an answer`,
        detail: expired ? `${x.customerName}, with no answer. Valid until ${shortDate(until)}` : `${x.customerName}. Valid until ${shortDate(until)}`,
        opens: { screen: 'document', id: x.id },
        overdue: false,
      }));

  const reminder = backupReminder(db, clock);
  const backup: NeedsYouItem[] = reminder.due
    ? [{
        key: 'backup',
        title: 'Make a Backup',
        detail: reminder.lastBackup
          ? `Your records changed since your last Backup on ${shortDate(reminder.lastBackup)}`
          : 'Your records changed and you have no Backup yet',
        opens: { screen: 'backup' },
        overdue: false,
      }]
    : [];

  return [...followUps, ...overdue, ...quotation(true), ...quotation(false), ...backup];
}
