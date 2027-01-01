// The phone's contacts, from the app's native module in modules/phone-contact:
// the phone's own picker gives one contact's name and the number picked with
// no permission; after the pick Mhizha asks to read contacts, only to fill that
// contact's email and address (fromContact.ts).
import { requireNativeModule } from "expo";
import {
  readContact,
  type ContactFill,
  type PhoneContacts,
} from "./fromContact";

const native = requireNativeModule<PhoneContacts>("PhoneContact");

/** Opens the picker and reads the contact picked; null when the User backs out. */
export const pickContact = (): Promise<ContactFill | null> =>
  readContact(native);
