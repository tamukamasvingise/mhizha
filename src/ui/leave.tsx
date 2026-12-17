import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Text, View } from 'react-native';
import { changed } from './changed';
import { Button, Sheet, styles as parts } from './parts';
import { useColours } from './theme';
import { space } from './tokens';

// Back on a form with a Save: when the form has changed, it asks "Discard your
// changes?" first; when it hasn't, it just goes back. The shell gives each
// screen a guard, so the phone's back button asks the same question.

/** What the phone's back button tries first on the screen on top; true when it was handled there. */
export type BackGuard = { current: (() => boolean) | null };
export const LeaveGuard = createContext<BackGuard | null>(null);

/** How many times this screen has come back on top; Home reads its once-a-visit card again on each. */
export const Visit = createContext(0);

/**
 * `now` is what the form holds; what it held when it opened is kept as the start.
 * `back` is for the top bar's back arrow, `saved` makes what it holds after the save
 * the start (for a form that stays open after Save), and `view` is the question's sheet.
 */
export function useAskBeforeLeaving(now: unknown, leave: () => void): { back: () => void; saved: () => void; view: ReactNode } {
  const c = useColours();
  const [start, setStart] = useState(now);
  // After Save, the start becomes what the form holds once the save has been shown.
  const [rebase, setRebase] = useState(false);
  if (rebase) {
    setRebase(false);
    setStart(now);
  }
  const [asking, setAsking] = useState(false);
  const isChanged = changed(start, now);
  const back = () => (isChanged ? setAsking(true) : leave());

  const guard = useContext(LeaveGuard);
  const latest = useRef(back);
  latest.current = back;
  useEffect(() => {
    if (!guard) return;
    const ask = () => {
      latest.current();
      return true;
    };
    guard.current = ask;
    return () => {
      if (guard.current === ask) guard.current = null;
    };
  }, [guard]);

  const view = (
    <Sheet visible={asking} title="Discard your changes?" onClose={() => setAsking(false)}>
      <Text style={[parts.body, { color: c.fg }]}>What you changed on this form has not been saved.</Text>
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
  return { back, saved: () => setRebase(true), view };
}
