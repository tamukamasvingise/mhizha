import { reloadAppAsync } from "expo";
import { Component, useEffect, useState, type ReactNode } from "react";
import { BackHandler, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { Db } from "../db";
import { Mark } from "../ui/Icon";
import { Button, styles as parts } from "../ui/parts";
import { useColours } from "../ui/theme";
import { lineHeight, space, type } from "../ui/tokens";
import { ProblemReportBody } from "./ProblemReport";

// The plain screen shown when something goes wrong: an unexpected error, or
// records that could not be opened or updated. Focused shell: the mark, no tabs.

/** The screen for an unexpected error. */
export function UnexpectedProblem({ db }: { db: Db | null }) {
  return (
    <ProblemScreen
      db={db}
      title="Something went wrong. Your records are safe."
      body="Restart Mhizha. If this keeps happening, send a problem report."
    />
  );
}

async function restart() {
  try {
    await reloadAppAsync("Restart from the problem screen");
  } catch {
    // Reloading is not possible here: the screen stays, and the User can close the app.
  }
}

/** `db` is the records as far as they could be opened, for the problem report. */
export function ProblemScreen({
  title,
  body,
  db,
}: {
  title: string;
  body: string;
  db: Db | null;
}) {
  const c = useColours();
  const insets = useSafeAreaInsets();
  const [report, setReport] = useState(false);

  useEffect(() => {
    if (!report) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      setReport(false);
      return true;
    });
    return () => sub.remove();
  }, [report]);

  return (
    <View
      style={[
        local.root,
        {
          backgroundColor: c.page,
          paddingTop: insets.top,
          paddingBottom: insets.bottom,
        },
      ]}
    >
      <ScrollView contentContainerStyle={local.main}>
        <View style={local.mark} accessible accessibilityLabel="Mhizha">
          <Mark colour={c.brand} />
          <Text style={[local.markText, { color: c.fg }]}>Mhizha</Text>
        </View>
        {report ? (
          <>
            <Text
              accessibilityRole="header"
              style={[local.title, { color: c.fg }]}
            >
              Problem report
            </Text>
            <ProblemReportBody db={db} />
            <Button label="Back" onPress={() => setReport(false)} />
          </>
        ) : (
          <>
            <Text
              accessibilityRole="header"
              style={[local.title, { color: c.fg }]}
            >
              {title}
            </Text>
            <Text style={[parts.body, { color: c.label }]}>{body}</Text>
            <View style={local.actions}>
              <Button primary label="Restart" onPress={restart} />
              <Button
                label="Send a problem report"
                onPress={() => setReport(true)}
              />
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

type BoundaryProps = {
  children: ReactNode;
  onError: (error: unknown) => void;
  db: Db | null;
};

/** Catches errors while drawing a screen and shows the problem screen instead. */
export class ProblemBoundary extends Component<
  BoundaryProps,
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    this.props.onError(error);
  }

  render() {
    if (this.state.failed) {
      return <UnexpectedProblem db={this.props.db} />;
    }
    return this.props.children;
  }
}

const local = StyleSheet.create({
  root: { flex: 1 },
  main: { padding: space.s4, paddingTop: space.s8, gap: space.s4 },
  mark: { flexDirection: "row", alignItems: "center", gap: space.s2 },
  markText: {
    fontSize: type.m,
    lineHeight: lineHeight(type.m),
    fontWeight: "700",
  },
  title: {
    fontSize: type.l,
    lineHeight: lineHeight(type.l),
    fontWeight: "700",
  },
  actions: { gap: space.s3 },
});
