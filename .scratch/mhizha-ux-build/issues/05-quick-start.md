# 05: Quick start

**What to build:** The setup wizard goes. First open becomes Welcome → Your name and number → Restore from backup → App lock (only with a screen lock) → Home, with silent defaults. The name and number create the User and stand in for the Business. See the [spec](../../mhizha-ux/spec.md), First open.

**Blocked by:** 01

**Branch:** build/ux-05-quick-start

**Status:** in review

- [x] Welcome, Your name and number, Restore from backup (new restore icon), App lock, Home; wording from the quick start ticket
- [x] Name and phone both required; the Business takes them until set up
- [x] Restore replaces the name just typed; re-entry as today
- [x] App lock skipped without a screen lock
- [x] Defaults: Start date today, Accounting period default, Document numbers 1
- [x] First Issue of each type shows "Number: INV-1 · Change" on its confirm sheet
- [x] The emulator launch check and smoke run follow the new first open

## Comments

- Built on build/ux-05-quick-start. The number shows as it prints ("Number: INV-0001", with a Change button that sets the starting number in place) on the Quotation and Invoice issue sheet, on Check Payment for the first Receipt and on the Refund form; not when entering a Document again or for a Revision. The Phone field has "+ Add another number"; tags come with ticket 07. The emulator scripts' demo name is now "Demo Builder", the User's name standing in for the Business.
