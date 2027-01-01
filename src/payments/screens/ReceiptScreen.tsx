import { useReducer, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { formatUsd } from "../../core";
import {
  CancelledNotice,
  CancelSheet,
} from "../../corrections/screens/CorrectionParts";
import { PdfPart } from "../../documents/screens/DocumentScreen";
import type { Nav } from "../../people/screens/common";
import { longDate, longDateTime } from "../../dates";
import { List, Row, Section } from "../../ui/forms";
import { Button, SubTopBar, styles as parts } from "../../ui/parts";
import { useColours } from "../../ui/theme";
import { lineHeight, space, type } from "../../ui/tokens";
import { appliedNotice, appliedTitle, KEPT_AS_CREDIT } from "..";
import { usePayments } from "./PaymentScreen";

// One Receipt: who paid, how much, how and when, its PDF, and what it paid
// with the balance left on each Invoice when it was issued (and any part kept
// as Credit). A "Deposit applied" or "Credit applied" Receipt says no new money was received and names the Receipt the
// money was paid on. Cancel sits at the foot and asks first; a money
// Receipt that can't be Cancelled yet lists what to undo first.

export function ReceiptScreen({ id, nav }: { id: string; nav: Nav }) {
  const c = useColours();
  const pay = usePayments();
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  const [cancelling, setCancelling] = useState(false);
  const r = pay.receipt(id);
  const facts: [string, string][] = [["Issued", longDateTime(r.issuedAt)]];
  const applied = r.kind !== "money";
  if (r.dateReceived !== r.issueDate)
    facts.push(["Date received", longDate(r.dateReceived)]);
  if (!applied) facts.push(["How they paid", r.method]);

  return (
    <View style={styles.screen}>
      <SubTopBar title={r.number} onBack={nav.back} />
      <ScrollView contentContainerStyle={styles.main}>
        <View style={styles.head}>
          <Text style={[parts.small, { color: c.label }]}>
            {applied ? `Receipt · ${appliedTitle(r)}` : "Receipt"}
          </Text>
          <Text
            accessibilityRole="header"
            style={[styles.number, { color: c.fg }]}
          >
            {r.number}
          </Text>
          <Text
            style={[
              parts.body,
              parts.strong,
              { color: r.cancelled ? c.bad : c.fg },
            ]}
          >
            {`${r.cancelled ? "! Cancelled" : applied ? "Applied" : "Received"} · ${formatUsd(r.amount)}`}
          </Text>
          <Text style={[parts.body, { color: c.label }]}>{r.customerName}</Text>
        </View>
        {r.cancelled ? (
          <CancelledNotice cancelled={r.cancelled} nav={nav} />
        ) : null}
        {applied ? (
          <Text style={[parts.body, { color: c.fg }]}>{appliedNotice(r)}</Text>
        ) : null}

        <PdfPart id={id} number={r.number} />

        <List>
          {facts.map(([k, v], i) => (
            <Row
              key={k}
              first={i === 0}
              title={v}
              subtitle={k}
              label={`${k}: ${v}`}
            />
          ))}
        </List>

        <Section title={applied ? "What it was applied to" : "What it paid"}>
          <List>
            {r.lines.map((l, i) => (
              <Row
                key={`${l.appliedTo}-${i}`}
                first={i === 0}
                title={
                  l.jobTitle ? `${l.appliedTo} · ${l.jobTitle}` : l.appliedTo
                }
                subtitle={
                  l.appliedTo === KEPT_AS_CREDIT
                    ? "Held for them as Credit"
                    : l.balanceLeft > 0
                      ? `Left to pay then: ${formatUsd(l.balanceLeft)}`
                      : "✓ Paid in full"
                }
                right={
                  <Text style={[parts.amount, { color: c.fg }]}>
                    {formatUsd(l.amount)}
                  </Text>
                }
                onPress={
                  l.invoiceId
                    ? () => nav.open({ screen: "document", id: l.invoiceId! })
                    : undefined
                }
              />
            ))}
          </List>
        </Section>
        <Text style={[parts.small, { color: c.label }]}>{r.sumInWords}</Text>
        {!r.cancelled ? (
          <Button
            danger
            label={`Cancel ${r.number}`}
            onPress={() => setCancelling(true)}
          />
        ) : null}
      </ScrollView>
      <CancelSheet
        id={id}
        visible={cancelling}
        nav={nav}
        onClose={() => setCancelling(false)}
        onDone={() => {
          setCancelling(false);
          refresh();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  main: { padding: space.s4, paddingBottom: space.s8, gap: space.s4 },
  head: { gap: space.s1 },
  number: {
    fontSize: type.l,
    lineHeight: lineHeight(type.l),
    fontWeight: "700",
  },
});
