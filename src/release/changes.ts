// What changed in each version, in plain words for the User. Settings shows
// the notes of the installed version, the release notes and the site show the
// latest. A release needs an entry for its version (changes.test.ts). Newest
// first. Plain data with no imports, so the site and release scripts load it
// straight from Node.

export type Change = { version: string; notes: readonly string[] };

export const changes: readonly Change[] = [
  {
    version: '1.1.0',
    notes: [
      'Saving, upgrading and Restore are safer: a failed save or a full phone no longer puts your records at risk.',
      'Back and the App lock keep what you were typing.',
      'Invoices are due a set number of days after they are issued, and a part payment now shows on overdue Invoices.',
      'Customers can be found by any way of writing their phone number, saved with no phone, and you are warned before adding one twice.',
      'Backups can be copied to a folder you choose once, such as a memory card or cloud folder, and no longer grow with every PDF.',
      'Home and Documents open faster, forms have Next and Done on the keyboard, and the download is smaller.',
      'With the App lock on, the recent-apps view hides your records.',
    ],
  },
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
