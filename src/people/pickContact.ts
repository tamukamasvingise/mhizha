// The phone's own contact picker, from the app's native module in
// modules/phone-contact: one contact's name and the number picked, with no
// permission to read all contacts.
import { requireNativeModule } from 'expo';
import type { PickedContact } from './fromContact';

const native = requireNativeModule<{ pick(): Promise<PickedContact | null> }>('PhoneContact');

/** Opens the picker; null when the User backs out. */
export const pickContact = (): Promise<PickedContact | null> => native.pick();
