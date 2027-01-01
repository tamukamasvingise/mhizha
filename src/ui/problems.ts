import { useState } from "react";
import { AccessibilityInfo } from "react-native";
import { problemsAfter, refusal, type Problems } from "../core";

export type AttemptOptions = {
  /** Only these fields' problems are cleared once saved; a refusal adds its problems to those shown. */
  fields?: readonly string[];
  /** For a field saved as the User types: a refusal is shown but not announced. */
  quiet?: boolean;
  /** Runs after a refusal's problems are shown. */
  refused?: (problems: Problems) => void;
};

/**
 * A form's problems. `attempt` runs a save; if the User must fix something it
 * keeps the problems for the fields, says "Not saved." (or `notDone`; with null,
 * just the problems) to screen readers and returns false. `message` is all the
 * problems in one line.
 */
export function useProblems(
  notDone: string | null = "Not saved",
  initial: Problems = {},
) {
  const [problems, setProblems] = useState<Problems>(initial);
  const attempt = (save: () => void, options: AttemptOptions = {}): boolean => {
    const { fields, quiet, refused } = options;
    const e = refusal(save);
    setProblems(problemsAfter(problems, e, fields));
    if (!e) return true;
    if (!quiet)
      AccessibilityInfo.announceForAccessibility(
        notDone === null ? e.message : `${notDone}. ${e.message}`,
      );
    refused?.(e.problems);
    return false;
  };
  const message = Object.values(problems).join(" ") || undefined;
  return {
    problems,
    message,
    attempt,
    show: setProblems,
    clear: () => setProblems({}),
  };
}
