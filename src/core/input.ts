import { parseUsd, type ParsedAmount } from "./amounts";
import type { Cents } from "./money";

/** What the User must fix, by field, in plain words. */
export type Problems = Record<string, string>;

/** A save refused because of what the User typed or chose. `problems` maps a field to what to do. */
export class InputError extends Error {
  constructor(readonly problems: Problems) {
    super(Object.values(problems).join(" "));
    this.name = "InputError";
  }
}

/** Runs a save. Returns its InputError if the User must fix something, or null once saved; anything else is thrown on. */
export function refusal(save: () => void): InputError | null {
  try {
    save();
    return null;
  } catch (e) {
    if (e instanceof InputError) return e;
    throw e;
  }
}

/**
 * The problems to show after a save, given those shown before it. A save of
 * every field shows only its refusal's problems, or none once saved. A save of
 * some `fields` clears just those once saved, and adds its refusal's problems
 * to the ones shown.
 */
export function problemsAfter(
  shown: Problems,
  refused: InputError | null,
  fields?: readonly string[],
): Problems {
  if (!fields) return refused ? refused.problems : {};
  if (refused) return { ...shown, ...refused.problems };
  const left = { ...shown };
  for (const f of fields) delete left[f];
  return left;
}

/** What was typed, read: the values to save, or what the User must fix, by field. */
export type Read<T> =
  { ok: true; value: T } | { ok: false; problems: Problems };

/** What was typed, read as values to save. */
export const done = <T>(value: T): Read<T> => ({ ok: true, value });

/** What was typed, refused with the problems to show. */
export const refused = <T>(problems: Problems): Read<T> => ({
  ok: false,
  problems,
});

/** An amount typed in US$; blank is nothing. */
export function typedAmount(text: string): ParsedAmount {
  return text.trim() === "" ? { ok: true, cents: 0 } : parseUsd(text);
}

/** An amount as typed text, for its field as it opens: "200.00". */
export function amountText(cents: Cents): string {
  return (cents / 100).toFixed(2);
}

/** A number typed in whole digits, or undefined for anything else. */
export function wholeNumber(text: string): number | undefined {
  return /^\d+$/.test(text.trim()) ? Number(text.trim()) : undefined;
}
