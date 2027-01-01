// Every tap shows at once (DESIGN-SYSTEM.md, Motion): what is tappable looks
// different while pressed, and as before once let go.
import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet, Text, type StyleProp, type ViewStyle } from "react-native";
import { beforeEach, describe, expect, it } from "vitest";
import { resetPhone } from "../fakes/reactNative";
import { HowThisWorks } from "../help/HowThisWorks";
import { howItWorks } from "../help/help";
import { MoreDetailsRow, useMoreDetails } from "./MoreDetails";
import { Tappable, Toast } from "./parts";

beforeEach(resetPhone);

const lookOf = (role: "button" | "link", name: string) =>
  StyleSheet.flatten(
    screen.getByRole(role, { name }).props.style as StyleProp<ViewStyle>,
  );

function FilledMoreDetails() {
  return (
    <MoreDetailsRow
      more={useMoreDetails({
        groups: [
          {
            name: "note",
            summary: "Gate code 12",
            fields: [{ key: "note", label: "Note" }],
          },
        ],
        check: () => ({}),
      })}
    />
  );
}

describe("a tap shows at once", () => {
  it.each([
    [
      "the toast action",
      "button",
      "Undo",
      <Toast
        key="t"
        message="Marked done."
        action={{ label: "Undo", onPress: () => {} }}
      />,
    ],
    ["Fewer details", "button", "Fewer details", <FilledMoreDetails key="m" />],
    [
      "How this works",
      "link",
      `How this works: ${howItWorks[0]!.title}`,
      <HowThisWorks key="h" topic={howItWorks[0]!.id} />,
    ],
  ] as const)("on %s", async (_, role, name, drawn) => {
    await render(drawn);
    const before = lookOf(role, name);
    await fireEvent(screen.getByRole(role, { name }), "pressIn");
    expect(lookOf(role, name)).not.toEqual(before);
    await fireEvent(screen.getByRole(role, { name }), "pressOut");
    expect(lookOf(role, name)).toEqual(before);
  });

  it("with its own pressed look, only that one shows", async () => {
    await render(
      <Tappable
        accessibilityRole="button"
        accessibilityLabel="Own"
        onPress={() => {}}
        style={({ pressed }) => ({ padding: pressed ? 2 : 1 })}
      >
        <Text>Own</Text>
      </Tappable>,
    );
    await fireEvent(screen.getByRole("button", { name: "Own" }), "pressIn");
    expect(lookOf("button", "Own")).toEqual({ padding: 2 });
  });
});
