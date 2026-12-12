# 08: No import cycles between feature modules

**What to build:** Today documents ↔ payments, documents ↔ corrections, opening ↔ payments and others import each other. What crosses is small. Move each shared piece to the lowest module that owns its meaning:
- the print snapshot (`FrozenCopy`, `signerFor`) out of `documents`, to where printing is prepared;
- what a Payment was applied to (`appliedTo` in `payments/allocations`), used by documents and opening, to `ledger`;
- Cancellation and Write-off records (`corrections/records`), read by documents, to a module both can import;
- `receiptName` (opening), used by payments.

The intended order, lowest first: core → db → ledger → numbers and people → documents → payments and opening → corrections → review → screens and shell. Add a Vitest test that reads the imports under `src/` and fails on any cycle between top-level modules, other than the ones listed in it as allowed for now. That list should be empty by the end of this ticket, or say why each remaining cycle stays. See the [spec](../spec.md), point 2.

**Blocked by:** 02

**Branch:** build/shape-08-no-import-cycles

**Status:** ready-for-agent

- [ ] The cycle test exists and passes
- [ ] No cycle among documents, payments, corrections and opening
- [ ] No behaviour change; all tests pass
