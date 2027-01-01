// The release checklist (spec section 14): done on the owner's Galaxy S22
// Ultra with the signed APK from the draft release, and ticked in the release
// notes before the release is published. Plain data with no imports, so the
// release script loads it straight from Node.

export type CheckItem = { title: string; check: string };

export const releaseChecklist: readonly CheckItem[] = [
  {
    title: "Install over the previous version",
    check:
      "With Auto Blocker off, install the new mhizha.apk over the last published version. Every record and PDF is still there, Settings shows the new version, then turn Auto Blocker back on.",
  },
  {
    title: "App lock",
    check:
      "Turn App lock on in Settings, leave the app and come back: it asks for the phone’s own lock, and opens once unlocked.",
  },
  {
    title: "Backup through the Share menu",
    check:
      "Make a Backup, save it to Google Drive from the Share menu, and see the file there. Answer Yes, and Settings shows today as the last Backup.",
  },
  {
    title: "Copies to a folder",
    check:
      "On the Backup screen, under Copies to a folder, tap Pick a folder, make a change, and see a copy appear in that folder. Restart the phone, make another change the next day, and a new copy appears without picking the folder again.",
  },
  {
    title: "Reminders",
    check:
      "A follow-up reminder and the weekly Backup reminder arrive with the app closed for days, after a restart, and with battery saver on. Delivery is best effort and may be late.",
  },
];
