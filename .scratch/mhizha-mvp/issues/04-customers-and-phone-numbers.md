# 04: Customers and phone numbers

**What to build:** Make Customers easy to find and hard to add twice, with phone numbers checked properly. See the [spec](../spec.md), Phone numbers.

- **2P-6:** `src/people/index.ts:363`: phone search misses other ways of writing the same number (+263, 0, spaces). Compare digits in international form, using the Customer's country.
- **R4-3:** `src/people/index.ts:103`: any 5 digits pass. Check for a plausible length for the country.
- **R4-4:** `src/people/index.ts:118` makes a phone required. Make it optional for a Customer.
- **R4-1:** `src/people/index.ts:226`: warn, with a "Save anyway" option, when the name or a phone matches an existing Customer.
- **SPD-6:** `src/people/screens/CustomersTab.tsx`: wait about 250 ms after typing before searching, and search with one query. The review's own section rates the full fix Medium.
- **R1-2:** `src/people/screens/CustomerForm.tsx:39` asks to read all contacts. Use the system picker for one contact instead.

**Blocked by:** none

**Branch:** build/mvp-04-customers-and-phone-numbers

**Status:** done

- [x] Searching "0772 123 456", "+263772123456" or "772123456" finds the same Customer
- [x] Too short or too long numbers for the country are refused with a plain message
- [x] A Customer saves with no phone
- [x] Adding a Customer with a matching name or phone warns and can still be saved
- [x] Search runs once after typing pauses, as one query
- [x] Picking a contact fills the name and number with no permission, then asks for the contacts permission and, if allowed, fills email and address (box reworded after the Owner's decision of 2026-12-17; the first wording was "The app no longer asks for contacts permission")
- [x] Typecheck and all tests pass

## Comments

- Contacts: expo-contacts reads a picked contact through queries that need READ_CONTACTS, so it is removed. A small local native module (`modules/phone-contact`, Kotlin) opens Android's own picker on phone numbers and reads only the row picked. READ_CONTACTS and WRITE_CONTACTS are now in `blockedPermissions`. The picker gives the contact's name and the one number picked; email and address are no longer filled in. Left unticked: picking a contact needs checking on an emulator build.
- Plausible lengths (digits after the country code): Zimbabwe 7 to 10, South Africa 9, Botswana 7 to 8, Mozambique 8 to 9, Zambia 9, Malawi 7 to 9, Namibia 7 to 10, United Kingdom 9 to 10, United States 10; any other country 7 to 15 (E.164). The same check now covers Site contact phones, WhatsApp, and the Business and User phones in setup (Zimbabwe unless a + code says otherwise).
- The duplicate warning also shows when changing a Customer to the name or phone of another.
- Outside scope: `contact.ts` `internationalDigits` (WhatsApp links) still assumes Zimbabwe for numbers without a code; it could use `worldDigits` with the Customer's country. `docs/research/expo-capabilities.md` still describes expo-contacts.
- 2026-12-17: The Owner asked for email and address to be filled again, with no contacts permission. Not built: Android's docs say the picked contact or number grants only that row, and reading the contact's email or address needs READ_CONTACTS. Without it, each needs its own picker (Android's email and postal-address pickers, one pick each). For the Owner: a second and third pick, the permission, or name and number only.
- 2026-12-17, Owner decision: ask for the contacts permission so the pick fills email and address again. Built on build/mvp-contacts: the system picker still gives the name and number with no permission; after the pick the module asks for READ_CONTACTS and, if allowed, reads that contact's email and first address. Refused or "don't ask again": name and number only, no error. READ_CONTACTS is declared in `modules/phone-contact` and no longer blocked; WRITE_CONTACTS stays blocked. The box "The app no longer asks for contacts permission" no longer applies as written and stays unticked; the permission prompt needs checking on an emulator build.
- 2026-12-17: The launch check no longer expects "Enter a phone number" when a Customer is saved empty, since a phone is now optional; it checks that only the name is asked for. The emulator run also found that a new Customer was missing from the Customers list after saving (the tab kept its old list underneath the opened screens). Fixed in `CustomersTab.tsx`, with a screen test.
- 2026-12-18: The first box is reworded to match the Owner's decision to ask for the contacts permission after the pick. It stays unticked: the system contact picker can't be driven on the CI emulators, so it needs a check on a phone.
- 2026-12-19: The Owner checked the test build of 052c36d on a phone: the picker fills the name and number, then asks for the contacts permission and fills email and address once allowed. First box ticked.
