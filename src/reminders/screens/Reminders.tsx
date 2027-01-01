import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AppState, Text } from "react-native";
import { useDb } from "../../shell/Records";
import { Button, Sheet, styles as parts } from "../../ui/parts";
import { useColours } from "../../ui/theme";
import {
  askToNotify,
  notifyPermission,
  syncReminders,
  syncRemindersIfChanged,
} from "../expo";
import { shouldExplain, WHY_NOTIFY } from "../permission";

/**
 * Keeps the phone's reminders in step with the records: set once when Mhizha
 * opens, then again only when the records they depend on have changed. Screens
 * that change a follow-up or a Backup set them straight away; leaving Mhizha
 * catches any other change (one stored value is read, nothing is set if
 * nothing changed).
 */
export function useKeepRemindersSet(): void {
  const db = useDb();
  useEffect(() => {
    syncReminders(db);
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "background") syncRemindersIfChanged(db);
    });
    return () => sub.remove();
  }, [db]);
}

// Once the User has answered (or closed the sheet), Mhizha does not ask again until it is next opened.
let askedThisSession = false;

/**
 * For the screens that set a reminder (a follow-up date, a saved Backup).
 * `remindersChanged()` sets the phone's reminders again and, the first time
 * a reminder is set, says why Mhizha would like to notify before Android asks.
 * Render `sheet` on the screen.
 */
export function useReminderPermission(): {
  remindersChanged: () => void;
  sheet: ReactNode;
} {
  const db = useDb();
  const c = useColours();
  const [open, setOpen] = useState(false);
  const mounted = useRef(true);
  useEffect(() => () => void (mounted.current = false), []);

  const remindersChanged = useCallback(() => {
    syncReminders(db);
    notifyPermission()
      .then((p) => {
        if (mounted.current && shouldExplain(p, askedThisSession))
          setOpen(true);
      })
      .catch((e) => db.logError("reminders", e));
  }, [db]);

  const close = () => {
    askedThisSession = true;
    setOpen(false);
  };
  const allow = () => {
    close();
    askToNotify()
      .then(() => syncReminders(db))
      .catch((e) => db.logError("reminders", e));
  };

  const sheet = (
    <Sheet visible={open} title={WHY_NOTIFY.title} onClose={close}>
      <Text style={[parts.body, { color: c.fg }]}>{WHY_NOTIFY.body}</Text>
      <Button primary label={WHY_NOTIFY.allow} onPress={allow} />
    </Sheet>
  );
  return { remindersChanged, sheet };
}
