// The phone side of reminders: expo-notifications. Android keeps the
// scheduled reminders itself and sets them again after the phone restarts or
// Mhizha is updated (expo-notifications' boot receiver, with
// RECEIVE_BOOT_COMPLETED); Mhizha also sets them from the records once when it
// opens and again when the records they depend on change. Delivery is best
// effort: without the exact-alarm permission Android may show one late.
import * as Notifications from "expo-notifications";
import type { Db } from "../db";
import type { NotifyPermission } from "./permission";
import { keepRemindersSet, type Notifier } from "./sync";

const CHANNEL = "reminders";

// A reminder due while Mhizha is open still shows.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

let channelReady: Promise<unknown> | null = null;
function channel() {
  channelReady ??= Notifications.setNotificationChannelAsync(CHANNEL, {
    name: "Reminders",
    description: "Follow-up days and the weekly Backup reminder",
    importance: Notifications.AndroidImportance.HIGH,
  });
  return channelReady;
}

const phone: Notifier = {
  scheduled: async () =>
    (await Notifications.getAllScheduledNotificationsAsync()).map(
      (n) => n.identifier,
    ),
  schedule: async (r) => {
    await channel();
    await Notifications.scheduleNotificationAsync({
      identifier: r.id,
      content: {
        title: r.title,
        body: r.body,
        data: r.customerId
          ? { kind: r.kind, customerId: r.customerId }
          : { kind: r.kind },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: r.at,
        channelId: CHANNEL,
      },
    });
  },
  cancel: (id) => Notifications.cancelScheduledNotificationAsync(id),
};

let running: Promise<void> = Promise.resolve();
const kept = new WeakMap<Db, ReturnType<typeof keepRemindersSet>>();

function inTurn(db: Db, how: "now" | "ifChanged"): Promise<void> {
  let keep = kept.get(db);
  if (!keep) kept.set(db, (keep = keepRemindersSet(db, Date.now, phone)));
  const k = keep;
  running = running.then(async () => {
    try {
      await k[how]();
    } catch (e) {
      db.logError("reminders", e);
    }
  });
  return running;
}

/** Sets the phone's reminders from the records. Never throws: a failure is logged and the next open tries again. */
export function syncReminders(db: Db): Promise<void> {
  return inTurn(db, "now");
}

/** Sets the phone's reminders again only if the records or the last Backup changed since they were last set. */
export function syncRemindersIfChanged(db: Db): Promise<void> {
  return inTurn(db, "ifChanged");
}

/**
 * Calls `opened` with the data of each reminder the User taps: the one that
 * started Mhizha (once) and any tapped while it runs. Returns a function that
 * stops listening.
 */
export function onReminderTapped(opened: (data: unknown) => void): () => void {
  const first = Notifications.getLastNotificationResponse();
  if (first) {
    Notifications.clearLastNotificationResponse();
    opened(first.notification.request.content.data);
  }
  const sub = Notifications.addNotificationResponseReceivedListener((r) => {
    Notifications.clearLastNotificationResponse();
    opened(r.notification.request.content.data);
  });
  return () => sub.remove();
}

export async function notifyPermission(): Promise<NotifyPermission> {
  const p = await Notifications.getPermissionsAsync();
  return {
    status: p.status as NotifyPermission["status"],
    canAskAgain: p.canAskAgain,
  };
}

/** Shows Android's own question. The Reminders channel is made first, as Expo advises for Android 13 and later. */
export async function askToNotify(): Promise<void> {
  await channel();
  await Notifications.requestPermissionsAsync();
}

/**
 * Test builds only (the emulator job): a reminder `seconds` from now on the
 * Reminders channel, to prove local reminders still fire without Firebase.
 * Returns when it is due.
 */
export async function scheduleTestReminder(seconds: number): Promise<Date> {
  await channel();
  const at = new Date(Date.now() + seconds * 1000);
  await Notifications.scheduleNotificationAsync({
    identifier: "self-test",
    content: {
      title: "Mhizha test reminder",
      body: "Local reminders work.",
      data: { kind: "self-test" },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: at,
      channelId: CHANNEL,
    },
  });
  return at;
}
