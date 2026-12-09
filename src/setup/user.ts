// The User: the one person using Mhizha on this phone, who signs the
// Business's Documents with their own name, signature and, if given, position.
// Plain TypeScript over `Db`.
import type { Db, Row } from '../db';
import { isPhone } from '../people';
import { cleanPhones, readPhones, type Phone } from '../people/phones';
import { businessDetails, SetupError } from './store';

export type UserDetails = {
  name: string;
  /** In the order the User gave them, each with its tag. */
  phones: Phone[];
  /** Free text; empty when not given. */
  position: string;
  signatureFileId: string | null;
};

const phoneProblem = 'Enter a phone number using digits, for example 077 123 4567.';

/** What must be fixed before the User can be saved, by field. Empty when none. */
export function userProblems(u: UserDetails): Record<string, string> {
  const p: Record<string, string> = {};
  if (!u.name.trim()) p.name = 'Enter your name.';
  if (cleanPhones(u.phones).length === 0) p.phones = 'Enter your phone number.';
  u.phones.forEach((ph, i) => {
    if (!isPhone(ph.number)) p[`phones.${i}`] = phoneProblem;
  });
  return p;
}

const row = (db: Db): Row | undefined => db.get('SELECT * FROM app_user LIMIT 1');

/** The User, or null before their name and number are saved. */
export function theUser(db: Db): UserDetails | null {
  const r = row(db);
  if (!r) return null;
  return {
    name: String(r.name),
    phones: readPhones(String(r.phones)),
    position: String(r.position),
    signatureFileId: r.signature_file_id == null ? null : String(r.signature_file_id),
  };
}

/** Saves the User: the first time it makes them; after that it changes the same User. */
export function saveUser(db: Db, u: UserDetails): void {
  const problems = Object.values(userProblems(u));
  if (problems.length) throw new SetupError(problems[0]);
  const values = {
    name: u.name.trim(),
    phones: JSON.stringify(cleanPhones(u.phones)),
    position: u.position.trim(),
    signature_file_id: u.signatureFileId,
  };
  const r = row(db);
  if (r) db.update('app_user', String(r.id), values);
  else db.insert('app_user', values);
}

/** Who signs a Document, as it is issued: kept in its frozen copy, so later changes never reach it. */
export type Signer = { name: string; position: string; signatureFileId: string };

/** Why a Document can't be issued yet: the User has not drawn their signature. */
export const SIGNATURE_NEEDED = 'Draw your signature first. It goes on every Document you issue.';

/** The User as they sign a Document now, or null while no signature is drawn. */
export function signer(db: Db): Signer | null {
  const u = theUser(db);
  if (!u?.signatureFileId) return null;
  return { name: u.name, position: u.position, signatureFileId: u.signatureFileId };
}

/**
 * Keeps the signature drawn at the first Issue. Before the User has given
 * their own name, the Business's name and numbers stand in for them (as on
 * the upgrade that made the User), so the signature has somewhere to go.
 */
export function keepIssueSignature(db: Db, fileId: string): void {
  if (row(db)) return setSignature(db, fileId);
  const b = businessDetails(db);
  if (!b) throw new SetupError('Enter the name of your business first.');
  db.insert('app_user', { name: b.name, phones: JSON.stringify(cleanPhones(b.phones)), position: '', signature_file_id: fileId });
}

/** Keeps the User's signature (a kept file), or removes it with null. */
export function setSignature(db: Db, fileId: string | null): void {
  const r = row(db);
  if (!r) throw new SetupError('Enter your name and number first.');
  db.update('app_user', String(r.id), { signature_file_id: fileId });
}
