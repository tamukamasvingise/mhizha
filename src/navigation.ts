// Where the User is in the app shell, and how the four tabs, Settings and the
// phone's back button move between places. Plain TypeScript, free of React.

import type { HowTopicId } from "./help/help";

export type TabId = "home" | "customers" | "documents" | "money";
export type TabIcon = "home" | "people" | "doc" | "wallet";

export type Tab = {
  id: TabId;
  label: string;
  icon: TabIcon;
  /** What an empty tab says: what will appear here and how it gets here. */
  empty: { title: string; body: string };
};

export const tabs: readonly Tab[] = [
  {
    id: "home",
    label: "Home",
    icon: "home",
    empty: {
      title: "Welcome to Mhizha",
      body: "Tap New to add your first Customer, then make an Invoice for them.",
    },
  },
  {
    id: "customers",
    label: "Customers",
    icon: "people",
    empty: {
      title: "No Customers yet",
      body: "The people and organisations you make Quotations and Invoices for are listed here. Tap New to add one.",
    },
  },
  {
    id: "documents",
    label: "Documents",
    icon: "doc",
    empty: {
      title: "No Documents yet",
      body: "Your Quotations, Invoices, Receipts and Refunds are listed here. Tap New to make one.",
    },
  },
  {
    id: "money",
    label: "Money",
    icon: "wallet",
    empty: {
      title: "No money recorded yet",
      body: "Money received and sales show here once you issue Invoices and record Payments.",
    },
  },
];

/** One thing New makes: its row on the New sheet, and the screen it opens. */
export type NewChoice = { title: string; subtitle: string; opens: Sub };

const newCustomer: NewChoice = {
  title: "Customer",
  subtitle: "A person or organisation you work for",
  opens: { screen: "customer-form" },
};
const everything: readonly NewChoice[] = [
  {
    title: "Quotation",
    subtitle: "Offer a price for a Job",
    opens: { screen: "invoice-step", step: "who", type: "QUO" },
  },
  {
    title: "Invoice",
    subtitle: "Invoice a Customer for a Job",
    opens: { screen: "invoice-step", step: "who" },
  },
  {
    title: "Payment",
    subtitle: "Money a Customer paid you, with its Receipt",
    opens: { screen: "payment" },
  },
  newCustomer,
];

/** What New offers on each tab, in order: one choice opens straight away, more open the New sheet. Money has no New button until it has actions of its own. */
export const newChoices: Readonly<Record<TabId, readonly NewChoice[]>> = {
  home: everything,
  customers: [newCustomer],
  documents: everything,
  money: [],
};

/** What a screen reader says the New button offers: "New Quotation, Invoice, Payment or Customer". */
export function newLabel(choices: readonly NewChoice[]): string {
  const titles = choices.map((x) => x.title);
  return `New ${[titles.slice(0, -1).join(", "), titles.at(-1)].filter(Boolean).join(" or ")}`;
}

/** The pages reached from Settings. `business` (Set up your Business), `you`, `look` and `payment` are the Finish setting up card's items; `name` and `contact` are Your business's own pages. */
export type SettingsPage =
  | "business"
  | "name"
  | "contact"
  | "you"
  | "look"
  | "payment"
  | "numbers"
  | "validity"
  | "start"
  | "period"
  | "opening"
  | "presales";

/** The one Invoice, or the Deposit on one Quotation (`id` is the Quotation), a Payment starts on. */
export type PaymentStart = { kind: "invoice" | "deposit"; id: string };

/** A screen opened over a tab, with a back button and no tabs or New button. */
export type Sub =
  | { screen: "customer"; id: string }
  /** A new Customer without `id`, otherwise a change to one. */
  | { screen: "customer-form"; id?: string }
  | { screen: "site-form"; customerId: string; id?: string }
  | { screen: "job-form"; customerId: string; id?: string }
  | { screen: "job"; id: string }
  /** One step of making an Invoice, or a Quotation (`type: 'QUO'`). `id` is the Draft, once there is one; its own type then wins. `reentry`: entering again that number after a Restore. */
  | {
      screen: "invoice-step";
      step: InvoiceStep;
      id?: string;
      type?: "QUO" | "INV";
      reentry?: number;
    }
  /** An Issued Document, or a Draft opened from a list. */
  | { screen: "document"; id: string }
  /** A Draft's pages as they would print, marked DRAFT. */
  | { screen: "preview"; id: string }
  /** Recording a Payment; it asks who paid when `customerId` is not given. `startsOn`: the one thing it starts on. `reentry`: entering again that Receipt number after a Restore. */
  | {
      screen: "payment";
      customerId?: string;
      startsOn?: PaymentStart;
      reentry?: number;
    }
  /** Paying back a Deposit or Credit held for the Customer; `quotationId` picks that Quotation's Deposit. `reentry`: entering again that Refund number after a Restore, asking who first when `customerId` is not given. */
  | {
      screen: "refund";
      customerId?: string;
      quotationId?: string;
      reentry?: number;
    }
  /** The Review of the latest Accounting period that has ended. */
  | { screen: "review" }
  /** A Settings page opened from somewhere else: the Finish setting up card, or the first Invoice's "Add how Customers pay you". */
  | { screen: "settings-page"; page: SettingsPage }
  /** A How this works topic from Help, opened by its screen's link. */
  | { screen: "help-topic"; id: HowTopicId };

/** The steps of making a Quotation or Invoice, one question each: who, which Job, the lines, then check and issue. */
export type InvoiceStep = "who" | "job" | "lines" | "check";
export const invoiceSteps: readonly InvoiceStep[] = [
  "who",
  "job",
  "lines",
  "check",
];

/** Where the User is: a tab, Settings (with `page`, one of its setup pages), the Price list or the problem report, and any sub screens opened over it, last on top. */
/** `prices` is the Price list, `methods` the Payment methods, `help` the Help page, `backup` Back up and `restore` Restore, sub screens of Settings. `report` is the problem report, and `backup` with `from: 'tab'` is Back up opened from Home's Needs you; `from` says whether it was opened from a tab or Settings. */
export type Place =
  | {
      tab: TabId;
      screen:
        | "tab"
        | "settings"
        | "prices"
        | "methods"
        | "help"
        | "backup"
        | "restore";
      page?: SettingsPage;
      subs?: readonly Sub[];
    }
  | {
      tab: TabId;
      screen: "report";
      from: "tab" | "settings";
      page?: undefined;
      subs?: undefined;
    }
  | {
      tab: TabId;
      screen: "backup";
      from: "tab";
      page?: undefined;
      subs?: undefined;
    };

export const start: Place = { tab: "home", screen: "tab" };

const withSubs = (from: Place, subs: readonly Sub[]): Place =>
  from.screen === "report"
    ? from
    : {
        tab: from.tab,
        screen: from.screen,
        ...(from.page ? { page: from.page } : {}),
        ...(subs.length > 0 ? { subs } : {}),
      };

export function selectTab(_from: Place, tab: TabId): Place {
  return { tab, screen: "tab" };
}

/** The full-screen pages: Settings, the Price list (`prices`), the Payment methods (`methods`), Help, Back up, Restore and the problem report. */
export type Page =
  "settings" | "prices" | "methods" | "help" | "backup" | "restore" | "report";

/** Opens a full-screen page over the current tab. Back up remembers when it was opened from a tab (Home's Needs you), and the problem report whether it came from a tab (the check banner) or from Settings or Help. */
export function openPage(from: Place, page: Page): Place {
  if (page === "report")
    return {
      tab: from.tab,
      screen: "report",
      from:
        from.screen === "settings" || from.screen === "help"
          ? "settings"
          : "tab",
    };
  if (page === "backup" && from.screen === "tab")
    return { tab: from.tab, screen: "backup", from: "tab" };
  return { tab: from.tab, screen: page };
}

export function openSettingsPage(from: Place, page: SettingsPage): Place {
  return { tab: from.tab, screen: "settings", page };
}

/** Opens a sub screen on top. */
export function open(from: Place, sub: Sub): Place {
  return withSubs(from, [...(from.subs ?? []), sub]);
}

/** Swaps the top sub screen for another, as when a saved form shows what it made. */
export function replace(from: Place, sub: Sub): Place {
  return withSubs(from, [...(from.subs ?? []).slice(0, -1), sub]);
}

/** Closes every step and the preview of a Draft (once it is issued or deleted), then opens `then` if given. */
export function leaveDraft(from: Place, id: string, then?: Sub): Place {
  const kept = (from.subs ?? []).filter(
    (s) =>
      !(s.screen === "invoice-step" && (s.id === id || s.id === undefined)) &&
      !(s.screen === "preview" && s.id === id),
  );
  return withSubs(from, then ? [...kept, then] : kept);
}

/** The Drafts with a step open at this place. */
export function openDrafts(place: Place): string[] {
  return [
    ...new Set(
      (place.subs ?? []).flatMap((s) =>
        s.screen === "invoice-step" && s.id !== undefined ? [s.id] : [],
      ),
    ),
  ];
}

/** The sub screen on top, or null when a tab or Settings shows. */
export function current(place: Place): Sub | null {
  return place.subs?.at(-1) ?? null;
}

/** The phone's back button: a sub screen closes, the report goes back where it came from, the Price list, Help, Back up, Restore and Settings pages go to Settings, Settings closes, other tabs go Home, Home exits. */
export function back(from: Place): Place | "exit" {
  if (from.subs?.length) return withSubs(from, from.subs.slice(0, -1));
  if (from.screen === "report") return { tab: from.tab, screen: from.from };
  if (from.screen === "backup" && "from" in from)
    return { tab: from.tab, screen: "tab" };
  if (
    from.screen === "prices" ||
    from.screen === "methods" ||
    from.screen === "help" ||
    from.screen === "backup" ||
    from.screen === "restore"
  )
    return { tab: from.tab, screen: "settings" };
  if (from.screen === "settings" && from.page)
    return { tab: from.tab, screen: "settings" };
  if (from.screen === "settings") return { tab: from.tab, screen: "tab" };
  if (from.tab !== "home") return start;
  return "exit";
}

/**
 * The screens kept open, bottom first, ending with `place` itself: each is
 * where Back from the one above it goes. They stay as they were (typing and
 * scroll) while covered, so Back returns to them unchanged.
 */
export function layers(place: Place): Place[] {
  const kept: Place[] = [place];
  let at = place;
  while (at.screen !== "tab" || (at.subs?.length ?? 0) > 0) {
    const under = back(at);
    if (under === "exit") break;
    kept.unshift(under);
    at = under;
  }
  return kept;
}
