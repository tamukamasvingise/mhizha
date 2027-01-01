import { useState } from "react";
import { AccessibilityInfo, StyleSheet, Text, View } from "react-native";
import { useDb } from "../../shell/Records";
import type { SettingsPage } from "../../navigation";
import { List, Row, SmallButton } from "../../ui/forms";
import { Tappable, styles as parts } from "../../ui/parts";
import { useColours } from "../../ui/theme";
import { radius, size, space } from "../../ui/tokens";
import { hasPaymentDetails, type CardItem } from "../finishing";
import { businessDetails, setFlag } from "../store";
import { numbers } from "../../numbers";

// The "Finish setting up" card at the top of Home, and the one link on the
// first Invoice's confirm sheet when no payment details are saved.

/** Each item opens only its own page. Gone once all four are done, or for good on Hide. `card` is what Home last read. */
export function SetupCard({
  card,
  onOpen,
}: {
  card: { show: boolean; items: CardItem[] };
  onOpen: (page: SettingsPage) => void;
}) {
  const c = useColours();
  const db = useDb();
  const [hidden, setHidden] = useState(false);
  if (!card.show || hidden) return null;
  const hide = () => {
    setFlag(db, "setupCardHidden", true);
    setHidden(true);
    AccessibilityInfo.announceForAccessibility(
      "Hidden. What is left stays in Settings.",
    );
  };
  return (
    <View
      style={[local.card, { backgroundColor: c.surface, borderColor: c.line }]}
    >
      <View style={local.head}>
        <Text
          accessibilityRole="header"
          style={[parts.body, parts.strong, local.title, { color: c.fg }]}
        >
          Finish setting up
        </Text>
        <SmallButton
          label="Hide"
          a11yLabel="Hide Finish setting up"
          onPress={hide}
        />
      </View>
      <List>
        {card.items.map((x, i) => (
          <Row
            key={x.id}
            first={i === 0}
            title={x.done ? `✓ ${x.title}` : x.title}
            label={x.done ? `${x.title}, done` : x.title}
            onPress={() => onOpen(x.id)}
          />
        ))}
      </List>
    </View>
  );
}

/** On the first Invoice's confirm sheet while no payment details are saved. It never stops the Issue. */
export function AddPaymentLink({ onOpen }: { onOpen: () => void }) {
  const c = useColours();
  const db = useDb();
  if (!numbers(db).firstIssued("INV") || hasPaymentDetails(businessDetails(db)))
    return null;
  return (
    <Tappable accessibilityRole="link" onPress={onOpen} style={local.link}>
      <Text
        style={[parts.body, parts.strong, local.underline, { color: c.fg }]}
      >
        Add how Customers pay you
      </Text>
    </Tappable>
  );
}

const local = StyleSheet.create({
  card: {
    borderWidth: size.hairline,
    borderRadius: radius.r,
    padding: space.s3,
    gap: space.s2,
  },
  head: { flexDirection: "row", alignItems: "center", gap: space.s2 },
  title: { flex: 1 },
  link: {
    minHeight: size.touch,
    alignSelf: "flex-start",
    justifyContent: "center",
  },
  underline: { textDecorationLine: "underline" },
});
