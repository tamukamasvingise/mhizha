import { beforeEach, describe, expect, it } from 'vitest';
import type { Db } from '../db';
import { noAddress, people, untagged, type People } from '../people';
import { recordBackupAnswer } from '../backup';
import { freshDb } from '../testing';
import { backupReminder, reminderPlan } from '.';

// Reminders (spec sections 5 and 11): the notifications the phone is told to
// show, worked out from the records each time.

/** Milliseconds at a time of day in Harare (two hours ahead of UTC). */
const harare = (date: string, time = '12:00') => Date.parse(`${date}T${time}:00+02:00`);

let now = harare('2026-11-02');
let db: Db;
let p: People;
let tendai: string;

const plan = () => reminderPlan(db, () => now);
const todayText = () => new Date(now + 2 * 3_600_000).toISOString().slice(0, 10);

function customer(name: string): string {
  return p.addCustomer({
    kind: 'person', name, phones: [untagged('077 123 4567')], whatsapp: '', email: '',
    address: { ...noAddress, city: 'Harare' }, taxNumber: '', firstSiteName: 'Home', note: '',
  });
}

beforeEach(() => {
  now = harare('2026-11-02');
  db = freshDb(() => now);
  p = people(db, () => todayText());
  tendai = customer('Tendai Moyo');
});

describe('Follow-up reminders', () => {
  it('none when no follow-up is set', () => {
    expect(plan().filter((r) => r.kind === 'follow-up')).toEqual([]);
  });

  it('shows on the follow-up date at 08:00 in Harare, naming the Customer', () => {
    p.setFollowUp(tendai, '2026-11-05');
    expect(plan()).toEqual([
      {
        id: `follow-up-${tendai}-2026-11-05`,
        kind: 'follow-up',
        at: harare('2026-11-05', '08:00'),
        title: 'Follow up Tendai Moyo',
        body: 'You set today to follow up. Open Mhizha to call or message them.',
      },
    ]);
  });

  it('moves when the date changes and goes when the follow-up is done', () => {
    p.setFollowUp(tendai, '2026-11-05');
    p.setFollowUp(tendai, '2026-11-09');
    expect(plan().map((r) => r.at)).toEqual([harare('2026-11-09', '08:00')]);
    p.followUpDone(tendai);
    expect(plan()).toEqual([]);
  });

  it('none once 08:00 on the day has passed: Needs you lists it instead', () => {
    p.setFollowUp(tendai, '2026-11-02');
    expect(plan()).toEqual([]);
    now = harare('2026-11-02', '07:30');
    expect(plan().map((r) => r.at)).toEqual([harare('2026-11-02', '08:00')]);
  });

  it('none for an archived Customer', () => {
    p.setFollowUp(tendai, '2026-11-05');
    p.archiveCustomer(tendai);
    expect(plan()).toEqual([]);
  });

  it('several Customers, soonest first', () => {
    const chipo = customer('Chipo Ndlovu');
    p.setFollowUp(tendai, '2026-11-20');
    p.setFollowUp(chipo, '2026-11-04');
    expect(plan().map((r) => r.title)).toEqual(['Follow up Chipo Ndlovu', 'Follow up Tendai Moyo']);
  });
});

describe('The weekly Backup reminder', () => {
  const backups = () => plan().filter((r) => r.kind === 'backup');
  const change = () => p.updateCustomer(tendai, { ...p.customer(tendai), taxNumber: String(now) });

  it('none while nothing has changed since Mhizha was first opened', () => {
    now = harare('2026-12-30');
    expect(backups()).toEqual([]);
    expect(backupReminder(db, () => now).due).toBe(false);
  });

  it('after a change with no Backup yet: once a week at 09:00, the first 09:00 more than 7 days after Mhizha was first opened', () => {
    now = harare('2026-11-03');
    change();
    expect(backups()).toEqual([
      {
        id: 'backup-2026-11-10',
        kind: 'backup',
        at: harare('2026-11-10', '09:00'),
        title: 'Time to make a Backup',
        body: 'Your records have changed and you have not made a Backup yet. Open Mhizha to make one.',
      },
      expect.objectContaining({ id: 'backup-2026-11-17', at: harare('2026-11-17', '09:00') }),
      expect.objectContaining({ id: 'backup-2026-11-24', at: harare('2026-11-24', '09:00') }),
      expect.objectContaining({ id: 'backup-2026-12-01', at: harare('2026-12-01', '09:00') }),
    ]);
    expect(backupReminder(db, () => now)).toEqual({ due: false, lastBackup: null });
  });

  it('is due (Needs you) once the change is in and the last Backup is more than 7 days old', () => {
    now = harare('2026-11-03');
    change();
    now = harare('2026-11-09', '11:59');
    expect(backupReminder(db, () => now).due).toBe(false);
    now = harare('2026-11-09', '12:01');
    expect(backupReminder(db, () => now)).toEqual({ due: true, lastBackup: null });
    expect(backups()[0]!.id).toBe('backup-2026-11-10');
    // Once the 09:00 one has gone by, the next is a week later, not tomorrow.
    now = harare('2026-11-10', '10:00');
    expect(backups()[0]!.id).toBe('backup-2026-11-17');
  });

  it('counts from the last Backup the User said was saved', () => {
    now = harare('2026-11-03');
    change();
    now = harare('2026-11-10', '15:00');
    recordBackupAnswer(db, true, now);
    expect(backups()).toEqual([]);
    expect(backupReminder(db, () => now).due).toBe(false);
    now = harare('2026-11-11');
    change();
    expect(backups()[0]).toEqual({
      id: 'backup-2026-11-18',
      kind: 'backup',
      at: harare('2026-11-18', '09:00'),
      title: 'Time to make a Backup',
      body: 'Your records have changed since your last Backup on 10 November 2026. Open Mhizha to make a new one.',
    });
    now = harare('2026-11-17', '15:01');
    expect(backupReminder(db, () => now)).toEqual({ due: true, lastBackup: '2026-11-10' });
  });

  it('a Backup the User did not save does not count', () => {
    now = harare('2026-11-03');
    change();
    now = harare('2026-11-10');
    recordBackupAnswer(db, false, now);
    expect(backupReminder(db, () => now)).toEqual({ due: true, lastBackup: null });
  });

  it('keeps the same weekly times however often it is worked out', () => {
    now = harare('2026-11-03');
    change();
    const first = backups().map((r) => r.id);
    now = harare('2026-11-04', '18:00');
    expect(backups().map((r) => r.id)).toEqual(first);
  });

  it('the update check and the logs are not changes to back up', () => {
    now = harare('2026-11-20');
    db.logError('test', 'a problem');
    db.insert('update_check', {});
    expect(backups()).toEqual([]);
  });

  it("the Review's own bookkeeping, written when Mhizha opens after a period ends, is not a change to back up", () => {
    now = harare('2026-12-02');
    db.insert('review_period', { period_start: '2026-11-01', period_end: '2026-11-30' });
    expect(backups()).toEqual([]);
  });

  it('comes after follow-ups due sooner', () => {
    now = harare('2026-11-03');
    change();
    p.setFollowUp(tendai, '2026-11-12');
    expect(plan().map((r) => r.id).slice(0, 3)).toEqual(['backup-2026-11-10', `follow-up-${tendai}-2026-11-12`, 'backup-2026-11-17']);
  });
});
