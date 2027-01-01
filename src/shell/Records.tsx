import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { Db, OpenProblem, OpenResult } from "../db";
import { checkOnOpen, type CheckRun } from "../health/checks";
import { ProblemScreen } from "./Problem";

// Hands the open records to every screen, and runs the checks on open once,
// just after the first screen shows, so they never hold it up.
// If the records could not be opened or updated, the problem screen says so in
// plain words instead.

const RecordsContext = createContext<Db | null>(null);
const CheckContext = createContext(false);
/** Puts other records in place of the open ones (after a Restore), with the checks already run on them. */
export type ReplaceRecords = (
  opened: OpenResult,
  checks: CheckRun | null,
) => void;
const ReplaceContext = createContext<ReplaceRecords>(() => {
  throw new Error("useReplaceRecords outside Records");
});

/** The open records. Only screens inside `Records` may call it. */
export function useDb(): Db {
  const db = useContext(RecordsContext);
  if (!db) throw new Error("useDb outside Records");
  return db;
}

/** After a Restore: the restored records take the place of the open ones, and every screen starts again on them. */
export function useReplaceRecords(): ReplaceRecords {
  return useContext(ReplaceContext);
}

/** Whether a check on open failed this time. */
export function useCheckFailed(): boolean {
  return useContext(CheckContext);
}

const titles: Record<OpenProblem, string> = {
  "too-new": "Update Mhizha first",
  "copy-failed": "Mhizha could not update",
  "rolled-back": "Mhizha could not update",
  failed: "Mhizha could not start",
};

type Props = {
  opened: OpenResult;
  children: ReactNode;
  /** Test builds only: show the failed-check banner without breaking records. */
  failCheckForTest?: boolean;
  /** Called when a Restore has put other records in place. */
  onReplaced: ReplaceRecords;
  /** The checks already run on these records (after a Restore), so they are not run twice. */
  checked?: CheckRun | null;
  /** Moves on with each Restore, so every screen starts again on the new records. */
  generation?: number;
};

export function Records({
  opened,
  children,
  failCheckForTest,
  onReplaced,
  checked,
  generation,
}: Props) {
  if (!opened.ok)
    return (
      <ProblemScreen
        title={titles[opened.problem]}
        body={opened.message}
        db={opened.db}
      />
    );
  return (
    <ReplaceContext.Provider value={onReplaced}>
      <OpenRecords
        key={generation ?? 0}
        db={opened.db}
        checked={checked ?? null}
        failCheckForTest={failCheckForTest}
      >
        {children}
      </OpenRecords>
    </ReplaceContext.Provider>
  );
}

function OpenRecords({
  db,
  checked,
  children,
  failCheckForTest,
}: {
  db: Db;
  checked: CheckRun | null;
  children: ReactNode;
  failCheckForTest?: boolean;
}) {
  const [failed, setFailed] = useState(checked?.failed ?? false);
  useEffect(() => {
    if (checked) return;
    // The next frame is the first screen drawn; the checks run straight after it.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const frame = requestAnimationFrame(() => {
      timer = setTimeout(() => setFailed(checkOnOpen(db).failed), 0);
    });
    return () => {
      cancelAnimationFrame(frame);
      if (timer !== undefined) clearTimeout(timer);
    };
  }, [db, checked]);
  return (
    <RecordsContext.Provider value={db}>
      <CheckContext.Provider value={failed || failCheckForTest === true}>
        {children}
      </CheckContext.Provider>
    </RecordsContext.Provider>
  );
}
