// The quick start a new install opens on: Welcome, your name and number,
// Restore from backup, App lock (only on a phone with a screen lock), then
// Home. Everything else starts at a silent default and waits for Settings.
// Plain TypeScript over `Db`.
import type { Db } from '../db';
import type { PlainDate } from '../dates';
import type { Phone } from '../people/phones';
import { businessDetails, businessSetUp, emptyBusiness, finishSetup, saveBusinessDetails, setAppLock, SetupError, startNew } from './store';
import { saveUser, theUser, userProblems } from './user';

export type QuickStartStep = 'welcome' | 'you' | 'restore' | 'lock';

/** The screens of the quick start, in order. The App lock is offered only if the phone has a screen lock. */
export function quickStartSteps(phoneHasLock: boolean): QuickStartStep[] {
  return phoneHasLock ? ['welcome', 'you', 'restore', 'lock'] : ['welcome', 'you', 'restore'];
}

export type YourNameAndNumber = { name: string; phones: Phone[] };

/**
 * Saves the User's name and numbers and starts the records: Start date today,
 * the usual Accounting period, Document numbers from 1. Until "Set up your
 * business" is saved, the Business takes the same name and numbers. Saving
 * again (after going back) changes both.
 */
export function startWithUser(db: Db, you: YourNameAndNumber, today: PlainDate): void {
  const current = theUser(db);
  const user = { position: '', signatureFileId: null, ...current, name: you.name, phones: you.phones };
  const problems = Object.values(userProblems(user));
  if (problems.length) throw new SetupError(problems[0]);
  db.transaction(() => {
    startNew(db, today);
    saveUser(db, user);
    if (!businessSetUp(db)) {
      const saved = theUser(db)!;
      saveBusinessDetails(db, { ...(businessDetails(db) ?? emptyBusiness()), name: saved.name, phones: saved.phones }, today);
    }
  });
}

/** Ends the quick start on Home. `lock` is the App lock answer, or null when the phone has no screen lock to offer. */
export function finishQuickStart(db: Db, lock: boolean | null): void {
  db.transaction(() => {
    if (lock !== null) setAppLock(db, lock);
    finishSetup(db);
  });
}
