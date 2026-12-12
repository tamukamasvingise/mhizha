// The setup modules' input error, kept apart so the numbers module can throw it without importing the store.

/** A setup rule was broken. The message is plain words for the User. */
export class SetupError extends Error {}

/** Throws the first of these problems as a SetupError; does nothing when there are none. */
export function throwFirstProblem(problems: Partial<Record<string, string>>): void {
  const first = Object.values(problems).find((x) => x !== undefined);
  if (first !== undefined) throw new SetupError(first);
}
