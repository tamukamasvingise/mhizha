import type { CustomerDetails } from '.';
import { untagged } from './phones';

// What a contact picked from the phone fills in on a new Customer. Plain
// TypeScript. The phone's own contact picker gives one contact's name and the
// one number picked, so Mhizha never needs permission to read all contacts.
// The number comes in untagged: the phone's own label is dropped.

type Maybe = string | null | undefined;

/** What the phone's contact picker gives back. */
export type PickedContact = { name?: Maybe; number?: Maybe };

export type ContactFill = Partial<Pick<CustomerDetails, 'name' | 'phones'>>;

/** The name and number the contact gives; what it lacks is left out, so what the User typed stays. */
export function fromContact(c: PickedContact): ContactFill {
  const name = (c.name ?? '').trim();
  const number = (c.number ?? '').trim();
  return { ...(name ? { name } : {}), ...(number ? { phones: [untagged(number)] } : {}) };
}
