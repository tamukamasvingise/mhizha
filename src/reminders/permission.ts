// Asking to notify (ticket 20): Android 13 and later ask the User before an
// app may show notifications; Android 10 to 12 allow them unasked. Mhizha asks
// when the first reminder is set, after saying why in plain words.

export type NotifyPermission = {
  status: "granted" | "denied" | "undetermined";
  canAskAgain: boolean;
};

/** Why Mhizha asks, shown before Android's own question. The sheet's Close is the way to say not now. */
export const WHY_NOTIFY = {
  title: "Allow reminders?",
  body: "Mhizha can remind you on the day you set to follow up a Customer, and once a week when it is time to make a Backup. Android will ask you to allow notifications.",
  allow: "Allow reminders",
} as const;

/** Whether to explain and ask now. `askedThisSession`: the User already answered since Mhizha opened. */
export function shouldExplain(
  p: NotifyPermission,
  askedThisSession: boolean,
): boolean {
  return p.status !== "granted" && p.canAskAgain && !askedThisSession;
}
