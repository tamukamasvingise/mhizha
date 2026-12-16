# 12: Privacy

**What to build:** Hide the app in the recent-apps view while the App lock is on, and let the User remove a Customer's personal details. See the [spec](../spec.md), Privacy.

- **3P-7:** `src/setup/screens/Start.tsx`: screens show in the recent-apps view. While the App lock is on, hide them from the recent-apps view and from screenshots.
- **R1-3:** `src/people/index.ts`: there is no way to clear a Customer's personal details. Add "Remove personal details": it blanks the phones, email, WhatsApp and address, and keeps the name and every Issued Document unchanged, because accounting records must be kept. Ask before doing it, and say that it can't be undone.

**Blocked by:** 02, 04

**Branch:** build/mvp-12-privacy

**Status:** open

- [ ] With the App lock on, the recent-apps view shows no record; with it off, nothing changes
- [ ] Removing a Customer's details blanks the contact fields; their Issued Documents and PDFs are unchanged (tested)
- [ ] Typecheck and all tests pass
