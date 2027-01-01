import { ACCOUNTS, type AccountCode } from "./accounts";
import type { Cents } from "./money";

export interface EntryLine {
  account: AccountCode;
  side: "debit" | "credit";
  amount: Cents;
  /** Required on per-Customer accounts (Customers owe, Deposits held, Credit held), refused elsewhere. */
  customerId?: string;
}

export interface EntryInput {
  /** Permanent id, unique in the journal. */
  id: string;
  /** The day the entry belongs to: YYYY-MM-DD. */
  accountingDate: string;
  /** The real time it was recorded: ISO 8601 with offset. */
  recordedAt: string;
  /** The Document or record that caused it. */
  source: { kind: string; id: string };
  lines: readonly EntryLine[];
}

export interface Entry extends EntryInput {
  /** Set on a reversing entry: the id of the entry it reverses. */
  reverses?: string;
}

/** The journal: every entry ever posted, oldest first. Never edited; only added to. */
export type Journal = readonly Entry[];

export const emptyJournal: Journal = [];

/** An entry was refused. Nothing was posted. */
export class LedgerError extends Error {
  override name = "LedgerError";
}

/** Post one entry. Returns the new journal; the old one is untouched. Throws LedgerError if refused. */
export function post(journal: Journal, input: EntryInput): Journal {
  return append(journal, { ...input, lines: [...input.lines] });
}

/**
 * Correct an entry by posting its exact reverse, dated the day of the correction. The original
 * stays. Refused for an entry already reversed, a reversing entry, or one whose money is used.
 */
export function reverse(
  journal: Journal,
  entryId: string,
  correction: { id: string; accountingDate: string; recordedAt: string },
): Journal {
  const original = journal.find((e) => e.id === entryId);
  if (!original)
    throw new LedgerError(
      `Entry ${entryId} can't be reversed: there is no such entry.`,
    );
  const entry = reversalOf(original, isReversed(journal, entryId), correction);
  refuseUnlessValid(entry, fromJournal(journal));
  return [...journal, entry];
}

/**
 * The exact reverse of `original`, dated the day of the correction. Refused for a reversing entry
 * or one already reversed. The caller still checks it against the balances (`checkEntry`).
 */
export function reversalOf(
  original: Entry,
  alreadyReversed: boolean,
  correction: { id: string; accountingDate: string; recordedAt: string },
): Entry {
  if (original.reverses !== undefined) {
    throw new LedgerError(
      `Entry ${original.id} can't be reversed: it is itself a reversal.`,
    );
  }
  if (alreadyReversed)
    throw new LedgerError(
      `Entry ${original.id} can't be reversed: it is already reversed.`,
    );
  return {
    ...correction,
    source: original.source,
    reverses: original.id,
    lines: original.lines.map((l) => ({
      ...l,
      side: l.side === "debit" ? "credit" : "debit",
    })),
  };
}

/** True when the entry has been reversed. */
export function isReversed(journal: Journal, entryId: string): boolean {
  return journal.some((e) => e.reverses === entryId);
}

function append(journal: Journal, entry: Entry): Journal {
  refuseUnlessValid(entry, fromJournal(journal));
  return [...journal, entry];
}

/**
 * What the check needs to know about the entries already posted: whether an id is used, and the
 * balance of a per-Customer account on its normal side. Kept as running figures in the records,
 * so a save need not re-read the whole journal.
 */
export interface PostedSoFar {
  idUsed(id: string): boolean;
  balance(account: AccountCode, customerId: string): Cents;
}

function fromJournal(journal: Journal): PostedSoFar {
  return {
    idUsed: (id) => journal.some((e) => e.id === id),
    balance: (account, customerId) =>
      accountBalance(journal, account, { customerId }),
  };
}

/** Throws LedgerError if the entry can't be posted after what is posted so far. */
export function checkEntry(entry: Entry, sofar: PostedSoFar): void {
  refuseUnlessValid(entry, sofar);
}

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

/** True for a real calendar day written YYYY-MM-DD. */
export function isAccountingDate(value: string): boolean {
  const m = DATE.exec(value);
  if (!m) return false;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.toISOString().slice(0, 10) === value;
}

function refuseUnlessValid(entry: Entry, sofar: PostedSoFar): void {
  const refuse = (why: string): never => {
    throw new LedgerError(`Entry ${entry.id} refused: ${why}.`);
  };
  if (!entry.id) refuse("it has no id");
  if (sofar.idUsed(entry.id)) refuse("the id is already used");
  if (!isAccountingDate(entry.accountingDate))
    refuse("the accounting date is not a real YYYY-MM-DD day");
  if (
    !TIME.test(entry.recordedAt) ||
    Number.isNaN(Date.parse(entry.recordedAt))
  ) {
    refuse("the recorded time is not an ISO 8601 time with an offset");
  }
  if (entry.lines.length < 2) refuse("it needs at least two lines");
  let debits = 0;
  let credits = 0;
  for (const line of entry.lines) {
    const account = ACCOUNTS[line.account as AccountCode] as
      (typeof ACCOUNTS)[AccountCode] | undefined;
    if (!account) refuse(`account ${line.account} does not exist`);
    if (!Number.isSafeInteger(line.amount) || line.amount <= 0) {
      refuse("every amount must be whole cents above zero");
    }
    if (account!.perCustomer && !line.customerId)
      refuse(`${account!.name} needs a Customer`);
    if (!account!.perCustomer && line.customerId !== undefined) {
      refuse(`${account!.name} is not kept per Customer`);
    }
    if (line.side === "debit") debits += line.amount;
    else if (line.side === "credit") credits += line.amount;
    else refuse("every line is a debit or a credit");
  }
  if (debits !== credits)
    refuse(`debits ${debits} do not equal credits ${credits}`);

  // Nothing applied beyond a balance: a Customer never owes less than nothing, and the Business
  // never holds less than nothing for a Customer.
  const change = new Map<string, Cents>();
  for (const l of entry.lines) {
    if (l.customerId === undefined) continue;
    const key = `${l.account}|${l.customerId}`;
    const normal = ACCOUNTS[l.account].normal;
    change.set(
      key,
      (change.get(key) ?? 0) + (l.side === normal ? l.amount : -l.amount),
    );
  }
  for (const [key, by] of change) {
    const [account, customerId] = key.split("|") as [AccountCode, string];
    if (sofar.balance(account, customerId) + by < 0) {
      refuse(
        `${ACCOUNTS[account].name} for Customer ${customerId} would go below nothing`,
      );
    }
  }
}

/**
 * The balance of an account on its normal side (a debit account counts debits as positive),
 * optionally for one Customer and up to an accounting date.
 */
export function accountBalance(
  journal: Journal,
  account: AccountCode,
  options: { customerId?: string; onOrBefore?: string } = {},
): Cents {
  const normal = ACCOUNTS[account].normal;
  let total = 0;
  for (const entry of journal) {
    if (options.onOrBefore && entry.accountingDate > options.onOrBefore)
      continue;
    for (const line of entry.lines) {
      if (line.account !== account) continue;
      if (
        options.customerId !== undefined &&
        line.customerId !== options.customerId
      )
        continue;
      total += line.side === normal ? line.amount : -line.amount;
    }
  }
  return total;
}
