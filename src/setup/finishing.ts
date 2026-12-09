// Finishing setup later (spec: Finishing setup later): the "Finish setting up"
// card on Home, what each of its items needs to be done, the Opening balances
// question asked once after the Business is first set up, Settings › You, and
// when the Start date stops changing. Plain TypeScript over `Db`.
import type { Db } from '../db';
import type { PlainDate } from '../dates';
import { isPhone } from '../people';
import { cleanPhones } from '../people/phones';
import { BRAND_COLOURS } from './colour';
import {
  businessDetails,
  businessSetUp,
  emptyBusiness,
  markBusinessSetUp,
  openingQuestionAsked,
  problemsWith,
  saveBusinessDetails,
  setupCardHidden,
  SetupError,
  type BusinessDetails,
} from './store';
import { saveUser, theUser, userProblems, type UserDetails } from './user';

/** The card's items, each matching one Settings page. */
export type CardItemId = 'business' | 'you' | 'look' | 'payment';
export type CardItem = { id: CardItemId; title: string; done: boolean };

const ITEMS: readonly { id: CardItemId; title: string; missing: string }[] = [
  { id: 'business', title: 'Set up your business', missing: 'business details' },
  { id: 'you', title: 'Your profile', missing: 'signature' },
  { id: 'look', title: 'Logo and colours', missing: 'logo' },
  { id: 'payment', title: 'How customers pay you', missing: 'payment details' },
];

/** Whether any bank or mobile money detail is saved. */
export function hasPaymentDetails(b: BusinessDetails | null): boolean {
  if (!b) return false;
  return [b.bankName, b.accountName, b.accountNumber, b.branch, b.mobileMoney].some((x) => x.trim() !== '');
}

function doneness(db: Db): Record<CardItemId, boolean> {
  const b = businessDetails(db);
  const plain = emptyBusiness();
  return {
    business: businessSetUp(db),
    you: theUser(db)?.signatureFileId != null,
    look: !!b && (b.logoFileId !== null || b.brandColour !== BRAND_COLOURS[0]!.hex || b.font !== plain.font),
    payment: hasPaymentDetails(b),
  };
}

/** The card's four items in order, each ticked when done. It shows until all are done, or the User hides it. */
export function setupCard(db: Db): { show: boolean; items: CardItem[] } {
  const done = doneness(db);
  const items = ITEMS.map((x) => ({ id: x.id, title: x.title, done: done[x.id] }));
  return { show: !setupCardHidden(db) && items.some((x) => !x.done), items };
}

/** Under Your business once the card is hidden: "Not finished: logo, payment details". Null when nothing is left, or while the card shows. */
export function notFinishedLine(db: Db): string | null {
  if (!setupCardHidden(db)) return null;
  const done = doneness(db);
  const left = ITEMS.filter((x) => !done[x.id]).map((x) => x.missing);
  return left.length ? `Not finished: ${left.join(', ')}` : null;
}

export type SetUpProblems = Partial<Record<'name' | 'phones' | 'line1' | 'suburb' | 'city' | 'email' | 'brandColour' | 'quotationValidDays', string>>;

/** What Set up your business needs: its own name, a phone, and the street, suburb and town. Empty when none. */
export function businessSetUpProblems(d: BusinessDetails): SetUpProblems {
  const p: SetUpProblems = { ...problemsWith(d) };
  if (cleanPhones(d.phones).length === 0) p.phones = 'Enter a phone number for your business.';
  else if (d.phones.some((ph) => !isPhone(ph.number))) p.phones = 'Enter a phone number using digits, for example 024 270 1234.';
  if (!d.address.line1.trim()) p.line1 = 'Enter the street address, or the stand number.';
  if (!d.address.suburb.trim()) p.suburb = 'Enter the suburb.';
  if (!d.address.city.trim()) p.city = 'Enter the town or city.';
  return p;
}

/** Saves Set up your business. From then on the Business has its own name and numbers. */
export function saveYourBusiness(db: Db, d: BusinessDetails, today: PlainDate): void {
  const problems = Object.values(businessSetUpProblems(d));
  if (problems.length) throw new SetupError(problems[0]);
  db.transaction(() => {
    saveBusinessDetails(db, d, today);
    if (!businessSetUp(db)) markBusinessSetUp(db);
  });
}

/** "Does anyone owe you money from before today?" waits to be asked: once, after the Business is first set up. */
export function needsOpeningQuestion(db: Db): boolean {
  return businessSetUp(db) && !openingQuestionAsked(db);
}

/** Saves Settings › You. Until the Business is set up, it keeps standing in with the same name and numbers. */
export function saveYou(db: Db, u: UserDetails, today: PlainDate): void {
  const problems = Object.values(userProblems(u));
  if (problems.length) throw new SetupError(problems[0]);
  db.transaction(() => {
    saveUser(db, u);
    if (!businessSetUp(db)) {
      const saved = theUser(db)!;
      saveBusinessDetails(db, { ...(businessDetails(db) ?? emptyBusiness()), name: saved.name, phones: saved.phones }, today);
    }
  });
}

export { startDateLocked } from './store';
