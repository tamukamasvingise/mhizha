import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Text, View } from "react-native";
import { changed } from "./changed";
import { Button, Sheet, styles as parts } from "./parts";
import { useColours } from "./theme";
import { space } from "./tokens";

// Back on a form with a Save: when the form has changed, it asks "Discard your
// changes?" first; when it hasn't, it just goes back. The shell gives each
// screen a guard, so the phone's back button asks the same question.

/**
 * What the shell tries first on the screen on top before taking the User away:
 * the phone's back button, or `instead` somewhere else (a tapped reminder).
 * True when it was handled there.
 */
export type BackGuard = { current: ((instead?: () => void) => boolean) | null };
export const LeaveGuard = createContext<BackGuard | null>(null);

/** How many times this screen has come back on top; Home reads its once-a-visit card again on each. */
export const Visit = createContext(0);

/**
 * `now` is what the form holds; what it held when it opened is kept as the start.
 * `back` is for the top bar's back arrow, `saved` makes what it holds after the save
 * the start (for a form that stays open after Save), and `view` is the question's sheet.
 */
export function useAskBeforeLeaving(
  now: unknown,
  leave: () => void,
): { back: () => void; saved: () => void; view: ReactNode } {
  const [start, setStart] = useState(now);
  // After Save, the start becomes what the form holds once the save has been shown.
  const [rebase, setRebase] = useState(false);
  if (rebase) {
    setRebase(false);
    setStart(now);
  }
  const [asking, setAsking] = useState(false);
  // Where Discard changes goes: back, or where the shell was taking the User.
  const [then, setThen] = useState<{ go: () => void } | null>(null);
  const isChanged = changed(start, now);
  const go = (instead?: () => void) => {
    if (!isChanged) return (instead ?? leave)();
    setThen(instead ? { go: instead } : null);
    setAsking(true);
  };
  const back = () => go();

  const guard = useContext(LeaveGuard);
  const latest = useRef(go);
  latest.current = go;
  useEffect(() => {
    if (!guard) return;
    const ask = (instead?: () => void) => {
      latest.current(instead);
      return true;
    };
    guard.current = ask;
    return () => {
      if (guard.current === ask) guard.current = null;
    };
  }, [guard]);

  const view = (
    <DiscardQuestion
      asking={asking}
      setAsking={setAsking}
      leave={then ? then.go : leave}
    />
  );
  return { back, saved: () => setRebase(true), view };
}

/**
 * The same question for a form in a sheet: `close` is for its ✕, Close, the
 * scrim and the phone's back. What the form holds each time the sheet opens is
 * kept as the start. Draw `view` next to the sheet; it opens over it.
 */
export function useAskBeforeClosing(
  visible: boolean,
  now: unknown,
  close: () => void,
): { close: () => void; view: ReactNode } {
  // The start is taken once the open sheet is drawn, so a form that fills itself as it opens starts filled.
  const [start, setStart] = useState(now);
  const latest = useRef(now);
  latest.current = now;
  useEffect(() => {
    if (visible) setStart(latest.current);
  }, [visible]);
  const [asking, setAsking] = useState(false);
  const ask = () =>
    visible && changed(start, now) ? setAsking(true) : close();
  return {
    close: ask,
    view: (
      <DiscardQuestion asking={asking} setAsking={setAsking} leave={close} />
    ),
  };
}

function DiscardQuestion({
  asking,
  setAsking,
  leave,
}: {
  asking: boolean;
  setAsking: (a: boolean) => void;
  leave: () => void;
}) {
  const c = useColours();
  return (
    <Sheet
      visible={asking}
      title="Discard your changes?"
      onClose={() => setAsking(false)}
    >
      <Text style={[parts.body, { color: c.fg }]}>
        What you changed on this form has not been saved.
      </Text>
      <View style={{ gap: space.s2 }}>
        <Button primary label="Keep editing" onPress={() => setAsking(false)} />
        <Button
          danger
          label="Discard changes"
          onPress={() => {
            setAsking(false);
            leave();
          }}
        />
      </View>
    </Sheet>
  );
}
