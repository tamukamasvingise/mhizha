# 01: Data changes

**What to build:** One database upgrade step for this pass: the User record, phone lists as number-and-tag pairs, the signature moved to the User, `building` on Customer and Site, the Business's Quotation validity days, and the stored flags for the setup card. Read and write functions for each, with no screens yet. See the [spec](../../mhizha-ux/spec.md), Data changes.

**Blocked by:** 00

**Branch:** build/ux-01-data-changes

**Status:** ready-for-agent

- [ ] A User record: name, phone list, position (optional), signature
- [ ] The signature is read from the User, not the Business; PDFs still find it
- [ ] Business, Customer and User phone lists hold number-and-tag pairs; the Business's two-number cap goes
- [ ] Customer and Site gain `building`; the Business's second address line holds Building or complex; Country defaults to Zimbabwe
- [ ] The Business gains "Quotations are valid for" days, default 30
- [ ] Stored: Business set up, card hidden, Opening balances question asked
- [ ] Upgrade tests on Node's SQLite; the saved sample databases still upgrade
