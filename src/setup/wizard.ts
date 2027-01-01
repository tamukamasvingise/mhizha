// The setup pages Settings opens, each saving its own part of the setup
// records, and the checks each runs before saving. (The setup wizard is gone:
// a new install opens on the quick start, quickStart.ts.)
import {
  problemsWith,
  type BusinessDetails,
  type BusinessProblems,
} from "./store";

export type StepId =
  | "business"
  | "name"
  | "you"
  | "contact"
  | "look"
  | "payment"
  | "signature"
  | "validity"
  | "numbers"
  | "start"
  | "period"
  | "opening"
  | "presales"
  | "lock";

/** Which Business details fields each page asks for. */
const FIELDS: Partial<Record<StepId, readonly (keyof BusinessProblems)[]>> = {
  business: ["name"],
  name: ["name"],
  contact: ["email"],
  look: ["brandColour"],
  validity: ["quotationValidDays", "paymentDueDays"],
};

/** What must be fixed on this step before moving on. Empty when none. */
export function stepProblems(
  id: StepId,
  d: BusinessDetails,
): Record<string, string> {
  const all = problemsWith(d);
  const out: Record<string, string> = {};
  for (const f of FIELDS[id] ?? []) if (all[f]) out[f] = all[f];
  return out;
}

/** The errors left once the User has changed some fields: each changed field's error goes; the same object if none did. */
export function clearFixed<E extends Record<string, string>>(
  errors: E,
  change: object,
): E {
  const keys = Object.keys(change);
  const fixed = Object.keys(errors).filter((e) =>
    keys.some((k) => e === k || e.startsWith(`${k}.`)),
  );
  if (fixed.length === 0) return errors;
  const left = { ...errors };
  for (const k of fixed) delete left[k];
  return left;
}
