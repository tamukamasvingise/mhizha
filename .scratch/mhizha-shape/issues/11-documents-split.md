# 11: documents split into its parts, one interface

**What to build:** `documents/index.ts` is 1,214 lines: one `documents(db, clock)` with 36 methods. Move its body into parts inside `documents/`, each owning one part of a Document's life: `drafts` (Drafts, Drafts entered again, the number a Draft will get), `issuing` (issue, and reading an Issued Document back), `quotations` (a Quotation's life after issue and the Invoices from it), `print` (what prints, the CANCELLED stamp, the PDF), `list` (the lists), over `rows` (the shared record helpers) and `types`. `documents()` stays exactly as callers see it, so callers and tests do not change. Splitting it into three objects was turned down: every caller would hold three, a bigger interface, not a deeper one. See the [spec](../spec.md).

**Blocked by:** none

**Branch:** build/documents-split

**Status:** done

- [x] `documents()` has the same 36 methods, and no caller or test changes
- [x] Every method body moves unchanged; calls between methods go to the part that owns them instead of `this`
- [x] All tests pass, with the import-cycle test
- [ ] The launch check and smoke run pass unchanged
