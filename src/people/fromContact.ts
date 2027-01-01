import type { CustomerDetails } from ".";
import { countryName, noAddress } from "./address";
import { untagged } from "./phones";

// What a contact picked from the phone fills in on a new Customer. Plain
// TypeScript. The phone's own contact picker gives one contact's name and the
// one number picked with no permission. After the pick Mhizha asks to read
// contacts, only to fill that contact's email and address; refused, the name
// and number still fill (spec: Phone numbers). The number comes in untagged:
// the phone's own label is dropped.

type Maybe = string | null | undefined;

/** What the phone's contact picker gives back: `id` names the contact for `details`. */
export type PickedContact = { id?: Maybe; name?: Maybe; number?: Maybe };

/** The picked contact's emails and postal addresses, read once contacts are allowed. */
export type ContactDetails = {
  emails?: Maybe[];
  addresses?: {
    street?: Maybe;
    city?: Maybe;
    region?: Maybe;
    country?: Maybe;
  }[];
};

/** The phone's contacts, as the native module (modules/phone-contact) offers them. */
export type PhoneContacts = {
  pick(): Promise<PickedContact | null>;
  /** Asks for permission to read contacts; true when allowed. */
  askToRead(): Promise<boolean>;
  details(id: string): Promise<ContactDetails | null>;
};

export type ContactFill = Partial<
  Pick<CustomerDetails, "name" | "phones" | "email" | "address">
>;

const t = (v: Maybe) => (v ?? "").trim();

/** What the contact gives; what it lacks is left out, so what the User typed stays. */
export function fromContact(
  c: PickedContact,
  more: ContactDetails = {},
): ContactFill {
  const name = t(c.name);
  const number = t(c.number);
  const email = (more.emails ?? []).map(t).find((e) => e !== "") ?? "";
  const a = more.addresses?.[0] ?? {};
  const address = {
    ...noAddress,
    lines: t(a.street),
    city: t(a.city),
    province: t(a.region),
    country: countryName(t(a.country)),
  };
  const hasAddress =
    address.lines !== "" ||
    address.city !== "" ||
    address.province !== "" ||
    address.country !== "";
  return {
    ...(name ? { name } : {}),
    ...(number ? { phones: [untagged(number)] } : {}),
    ...(email ? { email } : {}),
    ...(hasAddress ? { address } : {}),
  };
}

/** Opens the picker, then asks to read the one contact picked; null when the User backs out. */
export async function readContact(
  phone: PhoneContacts,
): Promise<ContactFill | null> {
  const picked = await phone.pick();
  if (!picked) return null;
  const id = t(picked.id);
  let more: ContactDetails = {};
  try {
    if (id && (await phone.askToRead())) more = (await phone.details(id)) ?? {};
  } catch {
    // Refused or unreadable: the name and number picked still fill.
  }
  return fromContact(picked, more);
}
