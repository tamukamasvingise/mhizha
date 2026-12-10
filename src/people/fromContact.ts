import type { CustomerDetails } from '.';
import { countryName } from './address';
import { untagged } from './phones';

// What a contact picked from the phone fills in on a new Customer. Plain
// TypeScript: the shape is the part of an expo-contacts contact Mhizha reads.
// Numbers come in untagged: the phone's own labels are dropped.

type Maybe = string | null | undefined;

export type PickedContact = {
  fullName?: Maybe;
  givenName?: Maybe;
  familyName?: Maybe;
  company?: Maybe;
  phones?: { number?: Maybe; label?: Maybe }[];
  emails?: { address?: Maybe }[];
  addresses?: { street?: Maybe; city?: Maybe; region?: Maybe; state?: Maybe; country?: Maybe; isoCountryCode?: Maybe }[];
};

export type ContactFill = Pick<CustomerDetails, 'kind' | 'name' | 'phones' | 'email' | 'address'>;

const t = (v: Maybe) => (v ?? '').trim();

export function fromContact(c: PickedContact): ContactFill {
  const person = t(c.givenName) !== '' || t(c.familyName) !== '';
  const company = t(c.company);
  const a = c.addresses?.[0] ?? {};
  return {
    kind: !person && company !== '' ? 'organisation' : 'person',
    name: t(c.fullName) || [t(c.givenName), t(c.familyName)].filter(Boolean).join(' ') || company,
    phones: (c.phones ?? []).map((p) => t(p.number)).filter((n) => n !== '').map(untagged),
    email: (c.emails ?? []).map((e) => t(e.address)).find((e) => e !== '') ?? '',
    address: { lines: t(a.street), building: '', suburb: '', city: t(a.city), province: t(a.region) || t(a.state), country: countryName(t(a.country) || t(a.isoCountryCode)) },
  };
}
