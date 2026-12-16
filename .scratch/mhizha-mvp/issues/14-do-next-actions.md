# 14: Do next actions

**What to build:** Each Do next row on Home carries its one main action. See the [spec](../spec.md), Do next actions.

- **HOME-2:** `src/documents/screens/Tabs.tsx`: put the main action on each Do next row, for example Record Payment on an owing Invoice, or Share PDF on a Document not yet sent. Share PDF and Record Payment already exist elsewhere, so reuse them. The rest of Home's changes (AST-1, HOME-1, HOME-3, HOME-4, LAY-3) come after GA.

**Blocked by:** 07

**Branch:** build/mvp-14-do-next-actions

**Status:** open

- [ ] Each kind of Do next row shows one action, which does the same as the action on the record's own screen
- [ ] Rows still open their record when tapped outside the action
- [ ] It follows DESIGN-SYSTEM.md, with a 48 touch target; the launch check and smoke run pass
