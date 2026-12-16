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

**Status:** open

- [ ] Searching "0772 123 456", "+263772123456" or "772123456" finds the same Customer
- [ ] Too short or too long numbers for the country are refused with a plain message
- [ ] A Customer saves with no phone
- [ ] Adding a Customer with a matching name or phone warns and can still be saved
- [ ] Search runs once after typing pauses, as one query
- [ ] The app no longer asks for contacts permission; picking a contact still fills the form
- [ ] Typecheck and all tests pass
