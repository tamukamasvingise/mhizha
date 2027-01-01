import { createContext, useContext } from "react";
import { ScrollView, StyleSheet, Text } from "react-native";
import { SubTopBar, Tappable, styles as parts } from "../ui/parts";
import { useColours } from "../ui/theme";
import { size, space } from "../ui/tokens";
import { howItWorks, type HowTopicId } from "./help";
import { TopicSteps } from "./HelpScreen";

// "How this works": the small link a screen shows instead of its explanation,
// and the Help topic it opens. The shell says how a topic opens, so any screen,
// sheet or Settings page can carry the link.

export const OpenHowItWorks = createContext<(id: HowTopicId) => void>(() => {});

/** A small "How this works" link to a Help topic. */
export function HowThisWorks({ topic }: { topic: HowTopicId }) {
  const c = useColours();
  const openTopic = useContext(OpenHowItWorks);
  const title = howItWorks.find((t) => t.id === topic)!.title;
  return (
    <Tappable
      accessibilityRole="link"
      accessibilityLabel={`How this works: ${title}`}
      onPress={() => openTopic(topic)}
      style={local.link}
    >
      <Text
        style={[parts.small, parts.strong, local.underline, { color: c.fg }]}
      >
        How this works
      </Text>
    </Tappable>
  );
}

/** One How this works topic, opened over the screen that linked to it. */
export function HelpTopicScreen({
  id,
  onBack,
}: {
  id: HowTopicId;
  onBack: () => void;
}) {
  const topic = howItWorks.find((t) => t.id === id)!;
  return (
    <>
      <SubTopBar title={topic.title} onBack={onBack} />
      <ScrollView contentContainerStyle={local.page}>
        <TopicSteps steps={topic.steps} />
      </ScrollView>
    </>
  );
}

const local = StyleSheet.create({
  link: {
    minHeight: size.touch,
    alignSelf: "flex-start",
    justifyContent: "center",
  },
  underline: { textDecorationLine: "underline" },
  page: { padding: space.s4 },
});
