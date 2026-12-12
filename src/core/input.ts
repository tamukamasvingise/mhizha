/** What the User must fix, by field, in plain words. */
export type Problems = Record<string, string>;

/** A save refused because of what the User typed or chose. `problems` maps a field to what to do. */
export class InputError extends Error {
  constructor(readonly problems: Problems) {
    super(Object.values(problems).join(" "));
    this.name = "InputError";
  }
}

/** Runs a save. Returns its InputError if the User must fix something, or null once saved; anything else is thrown on. */
export function refusal(save: () => void): InputError | null {
  try {
    save();
    return null;
  } catch (e) {
    if (e instanceof InputError) return e;
    throw e;
  }
}

/** What was typed, read: the values to save, or what the User must fix, by field. */
export type Read<T> = { ok: true; value: T } | { ok: false; problems: Problems };
