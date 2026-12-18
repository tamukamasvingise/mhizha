# 14: Do next actions

**What to build:** Each Do next row on Home carries its one main action. See the [spec](../spec.md), Do next actions.

- **HOME-2:** `src/documents/screens/Tabs.tsx`: put the main action on each Do next row, for example Record Payment on an owing Invoice, or Share PDF on a Document not yet sent. Share PDF and Record Payment already exist elsewhere, so reuse them. The rest of Home's changes (AST-1, HOME-1, HOME-3, HOME-4, LAY-3) come after GA.

**Blocked by:** 07

**Branch:** build/mvp-14-do-next-actions

**Status:** done

- [x] Each kind of Do next row shows one action, which does the same as the action on the record's own screen
- [x] Rows still open their record when tapped outside the action
- [x] It follows DESIGN-SYSTEM.md, with a 48 touch target; the launch check and smoke run pass

## Comments

- Actions chosen: follow-up Mark follow-up done (with Undo, as on the Customer); overdue Invoice Record Payment; Quotation waiting for an answer Share PDF (there is no "sent" record, so this resends it); expired Quotation Make a Revision (or Go on with the Draft Revision), since Mark Accepted needs its date sheet. Backup's action, Back up, opens the Back up screen like the row does, because a Backup needs its password and the "saved somewhere safe?" question there. The Owner may want different picks for the Quotation rows.
- Last box unticked: the action is a Small button at `size.touch` (48 since ticket 13) and follows DESIGN-SYSTEM.md, but the launch check and smoke run need the emulators.
- 2026-12-17: The Owner keeps Share PDF on a Quotation waiting for an answer, and Make a Revision on an expired one.
- 2026-12-18: CI run 50125631609 (commit 9579f42, merged in PR 24) passed the launch check and smoke run on Android 10 and Android 16, so the last box is ticked.
