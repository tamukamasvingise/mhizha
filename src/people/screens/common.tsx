import { useMemo } from "react";
import { Linking, StyleSheet } from "react-native";
import { today } from "../../dates";
import { useDb } from "../../shell/Records";
import type { Sub } from "../../navigation";
import { space } from "../../ui/tokens";
import { people, type People, type Place } from "..";

// What the Customer, Site and Job screens share.

/**
 * How a sub screen moves: open another on top, swap itself for another, go back,
 * or leave a Draft (closing all its steps) and open what it became.
 */
export type Nav = {
  open(sub: Sub): void;
  replace(sub: Sub): void;
  back(): void;
  leave(draftId: string, then?: Sub): void;
};

/** Customers, Sites and Jobs over the open records, with today on the phone. */
export function usePeople(): People {
  const db = useDb();
  return useMemo(() => people(db, today), [db]);
}

/** The Suburb and Town pairs typed before, for the Suburb suggestions. */
export function usePlaces(): Place[] {
  const p = usePeople();
  return useMemo(() => p.places(), [p]);
}

/** Opens a `tel:` or WhatsApp link; says so if the phone cannot. */
export async function openLink(
  url: string | null,
  failed: (message: string) => void,
  what: string,
) {
  if (!url) return;
  try {
    await Linking.openURL(url);
  } catch {
    failed(`This phone could not open ${what}.`);
  }
}

export const styles = StyleSheet.create({
  screen: { flex: 1 },
  main: { padding: space.s4, paddingBottom: space.s8, gap: space.s4 },
  group: { gap: space.s3 },
  buttons: { flexDirection: "row", flexWrap: "wrap", gap: space.s2 },
});
