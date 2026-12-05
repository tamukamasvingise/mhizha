import { describe, expect, it } from 'vitest';
import type { PlannedReminder } from '.';
import { setReminders, type Notifier } from './sync';

// Handing the plan to the phone: Android ends up holding exactly the planned
// reminders, and ones it already holds are left alone (so working the plan
// out again on every open never shows a reminder twice).

function fakePhone(held: string[] = []) {
  const ids = new Set(held);
  const calls: string[] = [];
  const phone: Notifier = {
    scheduled: async () => [...ids],
    schedule: async (r) => {
      calls.push(`schedule ${r.id}`);
      ids.add(r.id);
    },
    cancel: async (id) => {
      calls.push(`cancel ${id}`);
      ids.delete(id);
    },
  };
  return { phone, ids, calls };
}

const reminder = (id: string): PlannedReminder => ({ id, kind: 'backup', at: 1, title: 'Time to make a Backup', body: '' });

describe('setReminders', () => {
  it('sets every planned reminder on a phone holding none (as after a fresh install)', async () => {
    const { phone, ids } = fakePhone();
    await setReminders([reminder('backup-2026-11-10'), reminder('backup-2026-11-17')], phone);
    expect([...ids].sort()).toEqual(['backup-2026-11-10', 'backup-2026-11-17']);
  });

  it('cancels reminders no longer planned and keeps the ones still planned', async () => {
    const { phone, ids, calls } = fakePhone(['follow-up-a-2026-11-05', 'backup-2026-11-10']);
    await setReminders([reminder('backup-2026-11-10'), reminder('follow-up-a-2026-11-09')], phone);
    expect([...ids].sort()).toEqual(['backup-2026-11-10', 'follow-up-a-2026-11-09']);
    expect(calls).toEqual(['cancel follow-up-a-2026-11-05', 'schedule follow-up-a-2026-11-09']);
  });

  it('cancels everything when nothing is planned', async () => {
    const { phone, ids } = fakePhone(['backup-2026-11-10']);
    await setReminders([], phone);
    expect([...ids]).toEqual([]);
  });
});
