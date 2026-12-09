// The setup pages Settings opens, each saving its own part of the setup
// records, and the checks each runs before saving. (The setup wizard is gone:
// a new install opens on the quick start, quickStart.ts.)
import { isPhone } from '../people';
import { cleanPhones } from '../people/phones';
import { problemsWith, type BusinessDetails, type BusinessProblems } from './store';

export type StepId = 'business' | 'contact' | 'look' | 'payment' | 'signature' | 'numbers' | 'start' | 'period' | 'opening' | 'presales' | 'lock';

/** Which Business details fields each page asks for. */
const FIELDS: Partial<Record<StepId, readonly (keyof BusinessProblems)[]>> = {
  business: ['name'],
  contact: ['email'],
  look: ['brandColour'],
};

/** What must be fixed on this step before moving on. Empty when none. */
export function stepProblems(id: StepId, d: BusinessDetails): Record<string, string> {
  const all = problemsWith(d);
  const out: Record<string, string> = {};
  for (const f of FIELDS[id] ?? []) if (all[f]) out[f] = all[f];
  return id === 'contact' ? { ...contactProblems(d), ...out } : out;
}

/** The Business's contact and address: a phone, Street address, Suburb and Town or city are needed (spec: Fields per form). */
function contactProblems(d: BusinessDetails): Record<string, string> {
  const p: Record<string, string> = {};
  if (cleanPhones(d.phones).length === 0) p['phones.0'] = 'Enter a phone number.';
  d.phones.forEach((ph, i) => {
    if (!isPhone(ph.number)) p[`phones.${i}`] = 'Enter a phone number using digits, for example 077 123 4567.';
  });
  if (!d.address.line1.trim()) p['address.line1'] = 'Enter the Street address.';
  if (!d.address.suburb.trim()) p['address.suburb'] = 'Enter the Suburb.';
  if (!d.address.city.trim()) p['address.city'] = 'Enter the Town or city.';
  return p;
}

/** The errors left once the User has changed some fields: each changed field's error goes; the same object if none did. */
export function clearFixed<E extends Record<string, string>>(errors: E, change: object): E {
  const keys = Object.keys(change);
  const fixed = Object.keys(errors).filter((e) => keys.some((k) => e === k || e.startsWith(`${k}.`)));
  if (fixed.length === 0) return errors;
  const left = { ...errors };
  for (const k of fixed) delete left[k];
  return left;
}
