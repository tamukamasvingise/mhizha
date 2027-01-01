// Help: the site's tutorials, built into the app so they work offline, the
// How this works topics, and how to get help. Plain data; the Help page in
// Settings shows it, and the GitHub Pages site (ticket 23) is made from the same
// text so the two never differ. The How this works topics are in the app only.

export type HelpTopic = { id: string; title: string; steps: readonly string[] };

export const tutorials: readonly HelpTopic[] = [
  {
    id: "get-started",
    title: "Get started",
    steps: [
      "Type your name and phone number, then tap Next. They stand in as your business name and phone until you set up your business.",
      "If you used Mhizha before, tap Restore and pick your backup. Otherwise tap Skip.",
      "Choose whether to lock Mhizha with your phone's lock.",
      "On Home, the Finish setting up card lists what is left: your business, your profile, logo and colours, how customers pay you. Do each when it suits you, or tap Hide.",
      "To send your first Invoice, tap New on Home, then Invoice. The first time you issue a Document, Mhizha asks you to draw your signature.",
    ],
  },
  {
    id: "quotation",
    title: "Make a Quotation",
    steps: [
      "Tap New on Home, then Quotation. Or open the Customer or Job and tap New Quotation.",
      "Pick the Customer, or add a new one.",
      "If the Customer has one open Job, it is picked for you. Otherwise pick one, or type what the work is.",
      "Add the lines: pick items from your Price list or type your own, with how many and the price.",
      "Check the totals. Valid until, Deposit asked and Discount are under More details. Tap Issue; the first time, draw your signature.",
      "Share the PDF with the Customer, by WhatsApp or email.",
      "Until you issue it, a Quotation is a Draft: you can change it or delete it. One you leave with nothing in it is not kept.",
    ],
  },
  {
    id: "invoice",
    title: "Turn a Quotation into an Invoice",
    steps: [
      "Open the Quotation from Documents or from the Customer. Once the Customer agrees, mark it Accepted.",
      "Tap Make an Invoice. A Draft Invoice opens, ready to check, with the same lines and any Deposit paid taken off.",
      "Check the totals. If the work done differs, tap Change lines. Due date, Order No. and Discount are under More details.",
      "Tap Issue, then share the PDF with the Customer.",
      "An Issued Invoice is never changed. To correct one, use Cancel and replace.",
    ],
  },
  {
    id: "payment",
    title: "Record a payment",
    steps: [
      "Open the Invoice and tap Record Payment: what is left to pay is filled in. Or tap New on Home, then Payment, and pick the Customer who paid.",
      "Enter the amount, the date you received it and how they paid.",
      "If only one Invoice is owed, it is picked for you. Otherwise tick the Invoices it pays; the money fills the oldest first.",
      "Money paid before the work goes as a Deposit on their accepted Quotation. Money left over becomes Credit once you confirm.",
      "Tap Check Payment, then Save and issue Receipt. Mhizha issues a Receipt you can share with the Customer.",
    ],
  },
  {
    id: "backup",
    title: "Make a Backup",
    steps: [
      "Open Settings, This phone, and tap Back up.",
      "The first time, choose a backup password of at least 8 characters and type it twice. Write it down somewhere safe: it cannot be recovered.",
      "The Share menu opens. Save the file to Google Drive, email it to yourself or send it to a phone you trust.",
      "Mhizha asks if you saved it somewhere safe. Tap Yes once it is saved.",
      "Make a Backup at least once a week, and always before you install an update.",
    ],
  },
  {
    id: "restore",
    title: "Restore from a Backup",
    steps: [
      "On a new phone, install Mhizha, type your name and number, then tap Restore. On a phone already set up, open Settings, This phone, and tap Restore.",
      "Restoring replaces everything on this phone. Mhizha keeps a safety copy first and asks you to type RESTORE.",
      "Pick the backup file and enter its password.",
      "Check the Business name, the backup date and the counts, then continue.",
      "Enter the last number of each Document you issued after the Backup, then enter those Documents again from the Review. See Entering Documents again after a restore.",
    ],
  },
];

/** The explanations cut from the screens, each opened by its screen's "How this works" link. In the app's Help only. */
export const howItWorks = [
  {
    id: "deposit-credit",
    title: "Deposit and Credit",
    steps: [
      "A Deposit is money paid before the work, on an accepted Quotation. It stays the Customer's money until you invoice the work.",
      "When you issue an Invoice from that Quotation, the Deposit is taken off it, up to the Invoice total. The rest waits for the next Invoice.",
      "Credit is money you hold for a Customer that is tied to no Quotation: an overpayment, or the Deposit of a Quotation that was declined or cancelled.",
      'Use Credit on an Invoice only if the Customer agrees. Mhizha issues a "Credit applied" Receipt; no new money comes in.',
      "Deposits and Credit are not counted as earned until used on an Invoice. You can also pay them back with a Refund.",
    ],
  },
  {
    id: "discount-share",
    title: "Discount share",
    steps: [
      "A Discount on a Quotation is shared across the Invoices made from it.",
      "Each Invoice takes a share worked out from its subtotal. The last Invoice takes what is left.",
      "You can change the share before you issue the Invoice.",
    ],
  },
  {
    id: "reentry",
    title: "Entering Documents again after a restore",
    steps: [
      "A Backup holds your records up to the day it was made. Documents you issued after that are not in it.",
      "After a Restore, enter the last number of each type you issued, so no number is used twice. Each missing number shows in the Review.",
      "Tap Enter again and type it from the Customer's copy. It keeps its number and the day it was first issued, and its PDF says it was entered again.",
      "Enter Invoices first, then Receipts, so each Receipt finds what it paid. If an Invoice came from a Quotation, pick it: its Job and lines are copied and its Deposit is taken off again.",
      "If no copy survives but you know the total, use Details lost: the lines become one line at the real total. If nothing is known, Mark as lost: the number stays used and carries no money.",
    ],
  },
  {
    id: "opening-balances",
    title: "Opening balances",
    steps: [
      "Opening balances are money from before your Start date: what a customer owed you, or money you held for work not yet done.",
      "Add each one from your old records. They are dated on your Start date.",
      "A customer's opening debt is paid like an Invoice when you record their Payment. Money you held becomes their Credit, or the Deposit on a new Quotation once it is accepted.",
      "If one was entered wrongly, cancel it and add it again. A debt that will never be paid is written off instead, and the Write-off can be undone.",
    ],
  },
  {
    id: "start-date",
    title: "Start date",
    steps: [
      "The Start date is the day your records in Mhizha begin. It is the day you first opened Mhizha unless you change it.",
      "Money owed or held on that day goes in as Opening balances.",
      "You can change it until you issue your first Document or add an Opening balance. Then it is fixed.",
    ],
  },
  {
    id: "sales-before",
    title: "Sales before the Start date",
    steps: [
      "Your sales in each of the 12 months before your Start date.",
      "Mhizha uses them only to warn you as your sales near the VAT registration limit. Leave a month empty if you don't know it.",
      "Until they are entered, the VAT total on the Money tab leaves those months out.",
    ],
  },
] as const satisfies readonly HelpTopic[];

/** Which How this works topic a screen links to. */
export type HowTopicId = (typeof howItWorks)[number]["id"];

const more: readonly HelpTopic[] = [
  {
    id: "update",
    title: "Install an update",
    steps: [
      "When a new version is ready, Home says so. Make a Backup first.",
      "Tap Download. The Mhizha site opens with the install steps.",
      "Install it over the old version. Your records stay.",
    ],
  },
  {
    id: "new-key",
    title: "If Mhizha is ever built under a new key",
    steps: [
      "Each version is signed with the developer’s key, so Android only installs it over Mhizha from the same developer.",
      "If that key is ever lost, or someone else carries Mhizha on, the new build cannot install over the old one.",
      "Then make a Backup, uninstall Mhizha, install the new build and restore your Backup.",
    ],
  },
  {
    id: "support",
    title: "Getting help",
    steps: [
      "Open Settings and tap Send a problem report. It holds no Customer details, and you can read it before you share it.",
      "Ask for help at github.com/tamukamasvingise/mhizha/issues and attach the report.",
      "GitHub issues are public: anyone can read them. Never put Customer names, phone numbers, amounts or your backup password in one.",
      "Help is given when there is time. Nobody will ask you for a Backup.",
    ],
  },
];

/** Help on the site: the tutorials, then the rest of help. */
export const help: readonly HelpTopic[] = [...tutorials, ...more];

/** Help in the app: the tutorials, How this works, then the rest of help, Getting help last. */
export const appHelp: readonly HelpTopic[] = [
  ...tutorials,
  ...howItWorks,
  ...more,
];
