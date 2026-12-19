# 12: Privacy

**What to build:** Hide the app in the recent-apps view while the App lock is on, and let the User remove a Customer's personal details. See the [spec](../spec.md), Privacy.

- **3P-7:** `src/setup/screens/Start.tsx`: screens show in the recent-apps view. While the App lock is on, hide them from the recent-apps view and from screenshots.
- **R1-3:** `src/people/index.ts`: there is no way to clear a Customer's personal details. Add "Remove personal details": it blanks the phones, email, WhatsApp and address, and keeps the name and every Issued Document unchanged, because accounting records must be kept. Ask before doing it, and say that it can't be undone.

**Blocked by:** 02, 04

**Branch:** build/mvp-12-privacy

**Status:** done

- [x] With the App lock on, the recent-apps view shows no record; with it off, nothing changes
- [x] Removing a Customer's details blanks the contact fields; their Issued Documents and PDFs are unchanged (tested)
- [x] Typecheck and all tests pass

## Comments

- Recent-apps check left unticked: it needs a phone or emulator. The App lock now sets Android's FLAG_SECURE through a new local module, modules/secure-screen (set on start in Start.tsx and when the Settings switch changes).
- Remove personal details also blanks each of the Customer's Sites' address and contact phone, archived Sites included (the Owner, 2026-12-17). The tax number stays, for the Documents.
- 2026-12-19: The Owner checked the test build of 052c36d on a phone: with the App lock on, the recent-apps view shows no record; with it off, it shows the screen as before. First box ticked.
