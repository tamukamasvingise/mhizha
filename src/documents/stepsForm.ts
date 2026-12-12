// The Quotation and Invoice steps' rules for what the User types (spec: the
// shape work, point 1). Each reader takes the typed text and returns the values
// to save or the problems to show; the screen keeps only its state and layout.
// Plain TypeScript, free of React.
import { formatQuantity, parsePercent, parseQuantity, parseUsd, type Cents, type Discount, type Problems } from '../core';
import type { LineInput } from './index';

/** What was typed, read: the values to save, or what the User must fix, by field. */
export type Read<T> = { ok: true; value: T } | { ok: false; problems: Problems };

const done = <T>(value: T): Read<T> => ({ ok: true, value });
const refused = <T>(problems: Problems): Read<T> => ({ ok: false, problems });

/** A line's fields as typed on its sheet. The Unit is free text. */
export type LineTexts = { description: string; unit: string; quantity: string; unitPrice: string };

/** The line to save from its sheet, keeping what the sheet does not show (such as its Price list item). */
export function lineFrom(texts: LineTexts, line: LineInput): Read<LineInput> {
  const problems: Problems = {};
  if (texts.description.trim() === '') problems.description = 'Say what this line is for.';
  const quantity = parseQuantity(texts.quantity);
  if (!quantity.ok) problems.quantity = quantity.message;
  const price = parseUsd(texts.unitPrice);
  if (!price.ok) problems.unitPrice = price.message;
  if (!quantity.ok || !price.ok || problems.description) return refused(problems);
  return done({ ...line, description: texts.description, unit: texts.unit, quantity: quantity.thousandths, unitPrice: price.cents });
}

/** A line as typed text, for its sheet as it opens. A typed new line has no price yet, even when its Description starts filled in. */
export function lineTexts(line: LineInput, isNew: boolean): LineTexts {
  const unpriced = isNew && line.priceListItemId === null && line.unitPrice === 0;
  return {
    description: line.description,
    unit: line.unit,
    quantity: formatQuantity(line.quantity),
    unitPrice: unpriced ? '' : (line.unitPrice / 100).toFixed(2),
  };
}

/** The Discount, typed as an amount in US$ or a percentage; empty is none. */
export function discountFrom(kind: Discount['kind'], text: string): Read<Discount | null> {
  if (text.trim() === '') return done(null);
  if (kind === 'percent') {
    const pc = parsePercent(text);
    return pc.ok ? done({ kind: 'percent', tenths: pc.tenths }) : refused({ discount: pc.message });
  }
  const a = parseUsd(text);
  return a.ok ? done({ kind: 'amount', cents: a.cents }) : refused({ discount: a.message });
}

/** A Discount as typed text, for its field as it opens. */
export function discountText(discount: Discount | null): string {
  if (discount === null) return '';
  return discount.kind === 'amount' ? (discount.cents / 100).toFixed(2) : String(discount.tenths / 10);
}

/** An Invoice's share of its Quotation's Discount, in US$; empty is nothing. */
export function shareFrom(text: string): Read<{ kind: 'amount'; cents: Cents }> {
  const a = text.trim() === '' ? { ok: true as const, cents: 0 } : parseUsd(text);
  return a.ok ? done({ kind: 'amount', cents: a.cents }) : refused({ discount: a.message });
}

/** A Quotation's terms as typed behind More details. */
export type TermsTexts = { validUntil: string | null; deposit: string; leadTime: string };

/** A Quotation's terms to save. An empty Deposit asked is none; the Quotation refuses one of US$0.00. */
export function termsFrom(texts: TermsTexts): Read<{ validUntil: string | null; depositAsked: Cents | null; leadTime: string }> {
  const { validUntil, leadTime } = texts;
  if (texts.deposit.trim() === '') return done({ validUntil, depositAsked: null, leadTime });
  const a = parseUsd(texts.deposit);
  return a.ok ? done({ validUntil, depositAsked: a.cents, leadTime }) : refused({ depositAsked: a.message });
}

/** What is held for an Invoice at issue: its Quotation's Deposit, the Customer's Credit and what Cancelling an earlier Invoice gave back to it. */
export type Held = { deposit: Cents; credit: Cents; creditGivenBack: Cents; total: Cents };

export type Applying = {
  /** The Deposit applied unless the User types another amount: what is held, up to the Total. */
  depositOffered: Cents;
  /** The most Credit that can go on the Invoice once the Deposit is applied. */
  creditMost: Cents;
  /** The Credit applied unless the User types another amount: what was given back, up to the most. */
  creditOffered: Cents;
  /** What will be applied, or null while what was typed can't be read. */
  deposit: Cents | null;
  credit: Cents | null;
  /** What to fix before issuing: the Deposit first, then the Credit. */
  problems: Problems;
};

/** The Deposit and Credit to apply, from what was typed (null: left as offered; blank: nothing). More than is held is passed on for the issue to refuse. */
export function applyFrom(texts: { deposit: string | null; credit: string | null }, held: Held): Applying {
  const depositOffered = Math.min(held.deposit, Math.max(0, held.total));
  const deposit = amount(texts.deposit, depositOffered);
  const creditMost = Math.max(0, Math.min(held.credit, held.total - (deposit.ok ? deposit.cents : 0)));
  const creditOffered = Math.min(held.creditGivenBack, creditMost);
  const credit = amount(texts.credit, creditOffered);
  const problems: Problems = !deposit.ok ? { deposit: deposit.message } : !credit.ok ? { credit: credit.message } : {};
  return {
    depositOffered,
    creditMost,
    creditOffered,
    deposit: deposit.ok ? deposit.cents : null,
    credit: credit.ok ? credit.cents : null,
    problems,
  };
}

function amount(text: string | null, offered: Cents) {
  if (text === null) return { ok: true as const, cents: offered };
  return text.trim() === '' ? { ok: true as const, cents: 0 } : parseUsd(text);
}

/** A Receipt number typed for a Document entered again: whole digits, or none. */
export function receiptNumberFrom(text: string): number | undefined {
  return /^\d+$/.test(text.trim()) ? Number(text.trim()) : undefined;
}

/** The real total of a Document entered again whose details are lost: more than US$0.00. */
export function lostTotalFrom(text: string): Read<Cents> {
  const a = parseUsd(text);
  if (!a.ok) return refused({ total: a.message });
  return a.cents > 0 ? done(a.cents) : refused({ total: 'Enter the real total, more than US$0.00.' });
}

/** The Job typed on "What is the work?": at the chosen Site, or else the Customer's first. Adding the Job checks it. */
export function workFrom(work: { title: string; siteId: string }, sites: readonly { id: string }[]): { title: string; siteId: string } {
  return { title: work.title, siteId: work.siteId || sites[0]?.id || '' };
}
