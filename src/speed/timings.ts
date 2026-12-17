// Times the busy screens over the large sample (ticket 08): opening Home,
// opening Documents and recording a Payment. Each time is the reading or
// saving the screen does, not the drawing. The `.test` app runs this on the
// emulator (mhizha-test://self-test/speed) and CI fails over the limits.
import { openDatabase, type Db } from '../db';
import type { SqlPlatform } from '../db/sql';
import type { RandomBytes } from '../db/uuid';
import { todayAt } from '../dates';
import { documents } from '../documents';
import { needsYou } from '../home';
import { totalOwed } from '../ledger';
import { money } from '../money';
import { payments } from '../payments';
import { fillLarge, type LargeSize } from './largeRecords';

export type Timed = 'home' | 'documents' | 'payment';
export const TIMED: Record<Timed, string> = { home: 'Opening Home', documents: 'Opening Documents', payment: 'Recording a Payment' };

/**
 * The most each may take on the emulator, in milliseconds. Before ticket 08,
 * on a laptop with Node, Home took about 3.4 s, Documents 1.2 s and a Payment
 * 0.1 s over the large sample; these limits are twice that with room for a
 * slower emulator, until the first CI run gives the emulator's own times.
 * Then set each to twice its CI time, and lower them as the speed tickets land.
 */
export const LIMITS_MS: Record<Timed, number> = { home: 20_000, documents: 8_000, payment: 2_000 };

export type Timing = { name: Timed; ms: number; limitMs: number; ok: boolean };

/** Runs each once to warm up, then times the second run. `now` is a millisecond timer. */
export function timeBusyScreens(db: Db, clock: () => number, now: () => number, limits = LIMITS_MS): Timing[] {
  const today = todayAt(clock());
  const docs = documents(db, clock);
  const home = () => {
    // What Home reads as it opens (src/documents/screens/Tabs.tsx, HomeTab).
    totalOwed(db);
    money(db, clock).vat();
    needsYou(db, clock);
    documents(db, clock).list();
    documents(db, clock).list();
  };
  const list = () => documents(db, clock).list({ withLost: true });
  const pay = () => {
    const owing = docs.list({ filter: 'invoices' }).find((x) => x.status === 'unpaid' || x.status === 'part-paid' || x.status === 'overdue');
    if (!owing) throw new Error('The sample has no Invoice owing');
    const customerId = String(db.get('SELECT customer_id FROM document WHERE id = ?', [owing.id])!.customer_id);
    return () =>
      payments(db, clock).record({
        customerId, amount: 100, dateReceived: today, method: 'cash', otherDescription: '', parts: [{ invoiceId: owing.id, amount: 100 }], separate: false,
      });
  };
  const time = (fn: () => unknown) => {
    const start = now();
    fn();
    return now() - start;
  };
  const run: Record<Timed, () => number> = {
    home: () => (home(), time(home)),
    documents: () => (list(), time(list)),
    payment: () => (pay()(), time(pay())),
  };
  return (Object.keys(TIMED) as Timed[]).map((name) => {
    const ms = Math.round(run[name]());
    return { name, ms, limitMs: limits[name], ok: ms <= limits[name] };
  });
}

/** One line per time, as CI prints them. */
export function describeTimings(t: readonly Timing[]): string[] {
  return t.map((x) => `${x.ok ? '✓' : '!'} ${TIMED[x.name]}: ${x.ms} ms (limit ${x.limitMs} ms)`);
}

/**
 * Makes the large sample in its own new file on `platform`, times the busy
 * screens over it and deletes the file. For the `.test` app on the emulator.
 */
export function runSpeedCheck(o: { platform: SqlPlatform; random: RandomBytes; now: () => number; limits?: Record<Timed, number>; size?: LargeSize }): Timing[] {
  const name = 'large-sample.db';
  const clean = () => [name, `${name}.before-upgrade`, `${name}-wal`, `${name}-shm`].forEach((n) => o.platform.remove(n));
  clean();
  const time = { now: 0 };
  const opened = openDatabase({ platform: o.platform, name, appVersion: 'speed-check', random: o.random, clock: () => time.now });
  if (!opened.ok) throw new Error(`The large sample did not open: ${opened.problem}`);
  try {
    fillLarge(opened.db, time, o.size);
    return timeBusyScreens(opened.db, () => time.now, o.now, o.limits);
  } finally {
    opened.db.close();
    clean();
  }
}
