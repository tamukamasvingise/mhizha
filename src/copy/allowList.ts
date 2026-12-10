// Lines the words test lets run past the limits in DESIGN-SYSTEM.md ("Words").
// A line is matched by its exact text, with each value written ${…}.

/** Loss warnings: lines that stop records or money being lost, Issue confirm lines included. At most 20 words, always on screen. */
export const lossWarnings: readonly string[] = [
  // backup/screens/BackupScreen.tsx
  'One file of all your records, locked with your password. Mhizha keeps no copy.',
  // backup/screens/RestoreScreen.tsx
  "This replaces everything on this phone. A copy of what's here is kept first.",
  'Enter the last number of each type you issued, so none is used twice. Leave blank if none.',
  // corrections/screens/CorrectionParts.tsx
  'It stays marked Cancelled, dated today. A Draft copy opens to correct and issue.',
  'It stays in your records marked Cancelled, dated today, and its number is never used again.',
  '${…} is owed again, dated today. Undo it before you record money they pay.',
  // documents/screens/InvoiceSteps.tsx
  'No copy survives? Enter the real total. It becomes one line, "Details lost after a restore".',
  "${…} for ${…}, valid until ${…}. It can't be changed or deleted after this.",
  "${…} will owe you ${…} from ${…}. It can't be changed or deleted after this.",
  // documents/screens/QuotationScreen.tsx
  'For a Quotation issued by mistake. It stays marked Cancelled; its number is never used again.',
  // review/screens/ReviewScreen.tsx
  'The number stays used, shows as Lost and carries no money. You can still enter it later.',
];
