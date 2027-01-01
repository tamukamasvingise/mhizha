// Screen tests: draws screens over real records with a stack of screens like
// the shell's, so a test can see where Save or Next goes. Not used by the app.
import { render } from "@testing-library/react-native";
import { useState, type ReactNode } from "react";
import { Text } from "react-native";
import type { Db } from "../db";
import type { Sub } from "../navigation";
import type { Nav } from "../people/screens/common";
import { Records } from "../shell/Records";
import { resetPhone } from "./reactNative";

/** Draws `first` over `db`; `draw` gives the screen for each place, as the shell's SubScreen does. */
export async function renderScreens(
  db: Db,
  first: Sub,
  draw: (sub: Sub, nav: Nav) => ReactNode,
) {
  resetPhone();
  const stack: Sub[] = [first];
  function Stack() {
    const [places, setPlaces] = useState<Sub[]>([first]);
    stack.splice(0, stack.length, ...places);
    const nav: Nav = {
      open: (sub) => setPlaces((x) => [...x, sub]),
      replace: (sub) => setPlaces((x) => [...x.slice(0, -1), sub]),
      back: () => setPlaces((x) => (x.length > 1 ? x.slice(0, -1) : x)),
      leave: (_draftId, then) =>
        setPlaces((x) => (then ? [...x.slice(0, -1), then] : x.slice(0, -1))),
    };
    const top = places.at(-1)!;
    return (
      <Records
        opened={{ ok: true, db, upgraded: null }}
        onReplaced={() => {}}
        checked={{ failed: false, results: [] }}
        generation={0}
      >
        {/* A new key per place, so each screen starts fresh as it does in the app. */}
        <ScreenAt key={places.length + JSON.stringify(top)}>
          {draw(top, nav)}
        </ScreenAt>
      </Records>
    );
  }
  await render(<Stack />);
  return { /** The screen on top now. */ top: () => stack.at(-1)! };
}

function ScreenAt({ children }: { children: ReactNode }) {
  return children;
}

/** In place of the Document screen, which draws PDFs: says which Document was opened. */
export function DocumentScreenStandIn({ sub }: { sub: Sub }) {
  return <Text>{`Opened ${JSON.stringify(sub)}`}</Text>;
}
