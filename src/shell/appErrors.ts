// Errors outside drawing a screen (a button's action, a late promise). A fatal
// one goes to the problem screen and its Restart; one that isn't fatal is
// logged and shown in a short notice, and the User carries on where they were.

export const NOT_FATAL_NOTICE =
  "Something went wrong. Your records are safe. Try again, or send a problem report.";

export type AppErrorParts = {
  logError: (place: string, error: unknown) => void;
  showProblem: () => void;
  showNotice: (text: string) => void;
};

/** The handler for React Native's global error hook. Not saying whether an error is fatal counts as fatal. */
export function appErrorHandler(parts: AppErrorParts) {
  return (error: unknown, isFatal?: boolean) => {
    parts.logError("app", error);
    if (isFatal === false) parts.showNotice(NOT_FATAL_NOTICE);
    else parts.showProblem();
  };
}
