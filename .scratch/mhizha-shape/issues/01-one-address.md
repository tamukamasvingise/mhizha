# 01: One Address

**What to build:** The Business's address uses the same `Address` as Customers and Sites (`people/address`: `lines`, `building`, `suburb`, `city`, `province`, `country`). Delete `Address` from `setup/store`. The Business record keeps its `address_line1` column, and setup's read and write map it to `lines`. The PDF and the Business form stop translating by hand. See the [spec](../spec.md), point 4.

**Blocked by:** none

**Branch:** build/shape-01-one-address

**Status:** ready-for-agent

- [ ] One `Address` type; `line1` appears only in setup's read and write of the Business record
- [ ] `pdf/invoice.ts` and the Business form (`setup/forms.tsx`) pass the address straight through
- [ ] The Business's problems are filed under `address.lines`, like a Customer's
- [ ] Existing tests pass; a test shows a Business address saved and read back, and printed the same as before
