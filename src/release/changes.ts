// What changed in each version, in plain words for the User. Settings shows
// the notes of the installed version, the release notes and the site show the
// latest. A release needs an entry for its version (changes.test.ts). Newest
// first. Plain data with no imports, so the site and release scripts load it
// straight from Node.

export type Change = { version: string; notes: readonly string[] };

export const changes: readonly Change[] = [
  {
    version: '1.0.0',
    notes: [
      'The first version of Mhizha.',
      'Quotations, Invoices, Receipts and Refunds with PDFs you can share.',
      'Customers, Sites, Jobs and a Price list.',
      'Payments, Deposits, Credit and Opening balances.',
      'Backup and Restore, reminders, and a monthly Review.',
    ],
  },
];

/** The notes for one version, or none if it has no entry. */
export function changesIn(version: string): readonly string[] {
  return changes.find((c) => c.version === version)?.notes ?? [];
}
