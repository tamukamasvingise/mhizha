// Motion (ticket 17): sheets slide in, and move not at all when the phone is
// set to reduce motion.
import { act, render, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import { beforeEach, describe, expect, it } from "vitest";
import { resetPhone, setReduceMotion } from "../fakes/reactNative";
import { Sheet } from "./parts";

beforeEach(resetPhone);

const sheet = (
  <Sheet visible title="Make something new" onClose={() => {}}>
    <Text>Invoice</Text>
  </Sheet>
);
type Drawn = {
  type: unknown;
  props: Record<string, unknown>;
  parent: Drawn | null;
};
/** How the sheet comes in: the animation of the window it sits in. */
const animation = () => {
  let node: Drawn | null = screen.getByText(
    "Make something new",
  ) as unknown as Drawn;
  while (node && node.type !== "Modal") node = node.parent;
  return node?.props.animationType;
};

describe("a sheet", () => {
  it("slides in", async () => {
    await render(sheet);
    expect(animation()).toBe("slide");
  });

  it("opens with no animation, from its first showing, when the phone is set to reduce motion", async () => {
    setReduceMotion(true);
    await render(sheet);
    expect(animation()).toBe("none");
  });

  it("follows the setting when it changes while Mhizha is open", async () => {
    await render(sheet);
    await act(async () => setReduceMotion(true));
    expect(animation()).toBe("none");
  });
});
