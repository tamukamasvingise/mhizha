import Constants from "expo-constants";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState, type ReactNode } from "react";
import { Linking, ToastAndroid } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import type { OpenResult } from "./db";
import type { CheckRun } from "./health/checks";
import { openAppDatabase } from "./db/appDatabase";
import { appErrorHandler } from "./shell/appErrors";
import { ProblemBoundary, UnexpectedProblem } from "./shell/Problem";
import { Records } from "./shell/Records";
import {
  PdfSelfTest,
  ReminderSelfTest,
  SelfTest,
  SpeedSelfTest,
} from "./shell/SelfTest";
import { Shell } from "./shell/Shell";
import { Start } from "./setup/screens/Start";

// Test builds answer these links from the emulator job.
const selfTestLinks = Constants.expoConfig?.extra?.selfTest === true;
const DB_CHECKS = "mhizha-test://self-test/db";
const PDF_CHECKS = "mhizha-test://self-test/pdf";
const SHOW_ERROR = "mhizha-test://self-test/error";
const CHECK_FAILED = "mhizha-test://self-test/check-failed";
const REMINDER = "mhizha-test://self-test/reminder";
const SPEED = "mhizha-test://self-test/speed";

function open(): OpenResult {
  try {
    return openAppDatabase();
  } catch {
    return {
      ok: false,
      problem: "failed",
      message: "Mhizha could not open its records. Restart to try again.",
      db: null,
    };
  }
}

// Errors outside drawing (a button's action, a late promise) reach this
// handler. It logs them; a fatal one switches to the problem screen instead of
// crashing, and one that isn't fatal shows a short notice and the app carries on.
let showProblem: (() => void) | null = null;
let opened: OpenResult | null = null;
const logError = (place: string, error: unknown) =>
  opened?.db?.logError(place, error);
ErrorUtils.setGlobalHandler(
  appErrorHandler({
    logError,
    showProblem: () => showProblem?.(),
    showNotice: (text) => ToastAndroid.show(text, ToastAndroid.LONG),
  }),
);

function Thrower(): ReactNode {
  throw new Error("Problem screen check from the emulator job");
}

export default function App() {
  const [{ records, checked, generation }, setRecords] = useState(() => ({
    records: (opened = open()),
    checked: null as CheckRun | null,
    generation: 0,
  }));
  const onReplaced = (next: OpenResult, checks: CheckRun | null) => {
    opened = next;
    setRecords((r) => ({
      records: next,
      checked: checks,
      generation: r.generation + 1,
    }));
  };
  const [failed, setFailed] = useState(false);
  const [link, setLink] = useState<string | null>(null);

  useEffect(() => {
    showProblem = () => setFailed(true);
    if (!selfTestLinks) return;
    Linking.getInitialURL().then(
      (u) => setLink(u ?? null),
      () => undefined,
    );
    const sub = Linking.addEventListener("url", (e) => setLink(e.url));
    return () => sub.remove();
  }, []);

  let screen: ReactNode;
  if (failed) screen = <UnexpectedProblem db={records.db} />;
  else if (link === DB_CHECKS) screen = <SelfTest />;
  else if (link === PDF_CHECKS) screen = <PdfSelfTest />;
  else if (link === REMINDER) screen = <ReminderSelfTest />;
  else if (link === SPEED) screen = <SpeedSelfTest />;
  else
    screen = (
      <Records
        opened={records}
        checked={checked}
        generation={generation}
        onReplaced={onReplaced}
        failCheckForTest={link === CHECK_FAILED}
      >
        {link === SHOW_ERROR ? (
          <Thrower />
        ) : (
          <Start>
            <Shell />
          </Start>
        )}
      </Records>
    );

  return (
    <SafeAreaProvider>
      <ProblemBoundary db={records.db} onError={(e) => logError("screen", e)}>
        {screen}
      </ProblemBoundary>
      <StatusBar style="auto" />
    </SafeAreaProvider>
  );
}
