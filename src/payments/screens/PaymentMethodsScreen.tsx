import { useReducer } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { Toggle } from "../../ui/fields";
import { List } from "../../ui/forms";
import { SubTopBar, styles as parts } from "../../ui/parts";
import { useColours } from "../../ui/theme";
import { useProblems } from "../../ui/problems";
import { size, space } from "../../ui/tokens";
import { usePayments } from "./PaymentScreen";

/** Settings > Payment methods: hide the ones the Business never uses. */
export function PaymentMethodsScreen({ onBack }: { onBack: () => void }) {
  const c = useColours();
  const pay = usePayments();
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  const { message: problem, attempt } = useProblems(null);
  const set = (code: Parameters<typeof pay.setHidden>[0], shown: boolean) => {
    if (attempt(() => pay.setHidden(code, !shown))) refresh();
  };
  return (
    <>
      <SubTopBar title="Payment methods" onBack={onBack} />
      <ScrollView contentContainerStyle={styles.main}>
        <Text style={[parts.body, { color: c.label }]}>
          {`Switch off the ways you're never paid. Old Receipts keep theirs.`}
        </Text>
        <List>
          {pay.methods().map((m, i) => (
            <View
              key={m.code}
              style={[
                styles.row,
                i > 0 && {
                  borderTopWidth: size.hairline,
                  borderTopColor: c.line,
                },
              ]}
            >
              <Toggle
                label={m.name}
                hint={
                  m.code === "other"
                    ? "You say how they paid each time"
                    : undefined
                }
                value={!m.hidden}
                onChange={(on) => set(m.code, on)}
              />
            </View>
          ))}
        </List>
        {problem ? (
          <Text
            accessibilityLiveRegion="polite"
            style={[parts.small, parts.problem, { color: c.bad }]}
          >
            {`! ${problem}`}
          </Text>
        ) : null}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  main: { padding: space.s4, gap: space.s4 },
  row: { paddingHorizontal: space.s3 },
});
