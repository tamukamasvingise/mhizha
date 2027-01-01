// Ticket 16's events for the fast-check harness: the hidden period-end
// adjustments as the app posts them, and the rules they must keep.
//
// - Invoiced but not finished: Sales to Unearned income, for what active
//   Invoices come to less their Write-offs.
// - Finished but not invoiced: Unbilled work to Sales.
// - Each is dated the last day of the period (the step's day) and reversed,
//   as a posting of the exact reverse, on the first day of the next.
// - Facts change while the period is open: both entries are reversed with
//   their own dates, and the adjustment is posted again (or not at all).
import {
  ACCOUNT,
  accountBalance,
  MONEY_ACCOUNTS,
  post,
  postings,
  reverse,
  type Entry,
  type EntryLine,
  type Journal,
} from "../core";
import { customerBalances } from "../core/checks";
import type { HarnessEvent, Pick } from "../core/harness/harness";
import type { Rule } from "../core/harness/rules";
import {
  accountingDate,
  replaceById,
  type AdjustmentRecord,
  type World,
} from "../core/harness/world";
import { ADJUSTMENT_SOURCE } from "./adjustments";

const swap = (lines: EntryLine[]): EntryLine[] =>
  lines.map((l) => ({ ...l, side: l.side === "debit" ? "credit" : "debit" }));
const nextDay = (date: string) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + 86_400_000)
    .toISOString()
    .slice(0, 10);

/** Posts an adjustment and its reverse on the next day; returns the world with its record. */
function postPair(
  w: World,
  kind: AdjustmentRecord["kind"],
  amount: number,
): World {
  const n = (w.adjustments ?? []).length + 1;
  const id = `adj${n}`;
  const end = accountingDate(w);
  const lines =
    kind === "unearned"
      ? postings.unearned({ amount })
      : postings.unbilled({ amount });
  const entryId = `e${w.journal.length + 1}`;
  const reversalId = `e${w.journal.length + 2}`;
  const source = { kind: ADJUSTMENT_SOURCE, id };
  let journal = post(w.journal, {
    id: entryId,
    accountingDate: end,
    recordedAt: `${end}T09:00:00Z`,
    source,
    lines,
  });
  journal = post(journal, {
    id: reversalId,
    accountingDate: nextDay(end),
    recordedAt: `${end}T09:00:00Z`,
    source,
    lines: swap(lines),
  });
  return {
    ...w,
    journal,
    adjustments: [
      ...(w.adjustments ?? []),
      { id, kind, amount, entryId, reversalId, active: true },
    ],
  };
}

/** What active Invoices come to less their Write-offs: an upper bound for what is unearned. */
const invoiced = (w: World) =>
  w.invoices
    .filter((i) => i.active && i.kind === "invoice")
    .reduce((s, i) => s + i.total - i.writtenOff, 0);

function unearnedAmount(w: World, pick: Pick): number {
  const most = invoiced(w);
  return most > 0 ? pick.int(1, most) : 0;
}

const invoicedNotFinished: HarnessEvent = {
  name: "Period-end adjustment: invoiced but not finished",
  plan: (world, pick) => {
    const amount = unearnedAmount(world, pick);
    if (amount <= 0) return null;
    return {
      describe: `adjust ${amount} invoiced but not finished`,
      run: (w) => postPair(w, "unearned", amount),
    };
  },
};

const finishedNotInvoiced: HarnessEvent = {
  name: "Period-end adjustment: finished but not invoiced",
  plan: (_world, pick) => {
    const amount = pick.int(1, 200_000);
    return {
      describe: `adjust ${amount} finished but not invoiced`,
      run: (w) => postPair(w, "unbilled", amount),
    };
  },
};

const workedOutAgain: HarnessEvent = {
  name: "Period-end adjustment worked out again",
  plan: (world, pick) => {
    const standing = (world.adjustments ?? []).filter((a) => a.active);
    if (!standing.length) return null;
    const adj = pick.oneOf(standing);
    const again = pick.chance(30) ? 0 : pick.int(1, 200_000);
    return {
      describe: `work ${adj.id} out again as ${again}`,
      run: (w) => {
        const original = w.journal.find((e) => e.id === adj.entryId)!;
        const reversal = w.journal.find((e) => e.id === adj.reversalId)!;
        let journal = w.journal;
        for (const e of [original, reversal]) {
          journal = reverse(journal, e.id, {
            id: `e${journal.length + 1}`,
            accountingDate: e.accountingDate,
            recordedAt: original.recordedAt,
          });
        }
        const next: World = {
          ...w,
          journal,
          adjustments: replaceById(w.adjustments ?? [], adj.id, {
            active: false,
          }),
        };
        return again > 0 ? postPair(next, adj.kind, again) : next;
      },
    };
  },
};

export const adjustmentEvents: readonly HarnessEvent[] = [
  invoicedNotFinished,
  finishedNotInvoiced,
  workedOutAgain,
];

const isAdjustment = (e: Entry) => e.source.kind === ADJUSTMENT_SOURCE;
const invoiceSales = (j: Journal) =>
  j
    .filter((e) => e.source.kind === "invoice")
    .reduce(
      (s, e) =>
        s +
        e.lines.reduce(
          (n, l) =>
            l.account === ACCOUNT.sales
              ? n + (l.side === "credit" ? l.amount : -l.amount)
              : n,
          0,
        ),
      0,
    );
const money = (j: Journal) =>
  MONEY_ACCOUNTS.reduce((s, a) => s + accountBalance(j, a), 0);

/** What adjustments must keep, checked after every step with the seven rules. */
export const adjustmentRules: readonly Rule[] = [
  {
    name: "Adjustments touch only Sales, Unearned income and Unbilled work",
    check: ({ after }) =>
      after.journal
        .filter(isAdjustment)
        .flatMap((e) =>
          e.lines
            .filter(
              (l) =>
                l.customerId !== undefined ||
                ![
                  ACCOUNT.sales,
                  ACCOUNT.unearnedIncome,
                  ACCOUNT.unbilledWork,
                ].includes(l.account as never),
            )
            .map(
              () =>
                `entry ${e.id} touches ${e.lines.map((l) => l.account).join(", ")}`,
            ),
        ),
  },
  {
    name: "Adjustments never change balances, money received or the sales shown",
    check: ({ before, after }) => {
      const added = after.journal.slice(before.journal.length);
      if (!added.length || !added.every(isAdjustment)) return [];
      const problems: string[] = [];
      for (const c of after.customers) {
        if (
          JSON.stringify(customerBalances(before.journal, c)) !==
          JSON.stringify(customerBalances(after.journal, c))
        ) {
          problems.push(`${c}'s balances moved`);
        }
      }
      if (money(before.journal) !== money(after.journal))
        problems.push("money moved");
      if (invoiceSales(before.journal) !== invoiceSales(after.journal))
        problems.push("the sales shown moved");
      return problems;
    },
  },
  {
    name: "Every adjustment is reversed: Unearned income and Unbilled work come back to nothing",
    check: ({ after }) => {
      const j = after.journal;
      const left =
        accountBalance(j, ACCOUNT.unearnedIncome) +
        accountBalance(j, ACCOUNT.unbilledWork);
      const problems =
        left === 0 ? [] : [`${left} is left in the hidden accounts`];
      for (const a of (after.adjustments ?? []).filter((x) => x.active)) {
        const e = j.find((x) => x.id === a.entryId)!;
        const r = j.find((x) => x.id === a.reversalId)!;
        if (r.accountingDate !== nextDay(e.accountingDate))
          problems.push(`${a.id} is not reversed the next day`);
      }
      return problems;
    },
  },
];
