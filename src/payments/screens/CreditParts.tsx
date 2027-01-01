import { useState } from "react";
import { AccessibilityInfo, StyleSheet, Text, View } from "react-native";
import { amountText, formatUsd, refusal } from "../../core";
import { HowThisWorks } from "../../help/HowThisWorks";
import type { Nav } from "../../people/screens/common";
import { TextField } from "../../ui/fields";
import { List, Row, Section } from "../../ui/forms";
import { Button, Sheet, styles as parts } from "../../ui/parts";
import { useColours } from "../../ui/theme";
import { useProblems } from "../../ui/problems";
import { radius, size, space } from "../../ui/tokens";
import { SIGN_TITLE, SignatureAsk } from "../../setup/screens/SignatureAsk";
import { signer } from "../../setup/user";
import { useDb } from "../../shell/Records";
import { usePayments } from "./PaymentScreen";
import { creditFrom } from "../form";
import { useAskBeforeClosing } from "../../ui/leave";

// Credit on the screens (spec section 6): Deposits and Credit are the
// Customer's money, shown apart from what they owe and never taken off it
// unless the User says so. Credit is suggested on an Invoice with money
// owing, and on the Customer; applying it issues a "Credit applied" Receipt.

/** On an Invoice with money owing: "Tendai has US$50.00 Credit", and Apply Credit, which asks how much first. */
export function CreditOffer({
  invoiceId,
  customerName,
  nav,
}: {
  invoiceId: string;
  customerName: string;
  nav: Nav;
}) {
  const c = useColours();
  const pay = usePayments();
  const db = useDb();
  const [open, setOpen] = useState(false);
  // The first Receipt with no signature drawn asks for it in this same sheet, then applies.
  const [signing, setSigning] = useState(false);
  const [text, setText] = useState("");
  const { message: error, attempt, show, clear } = useProblems("Not applied");
  const { held, most } = pay.creditFor(invoiceId);
  const leave = useAskBeforeClosing(open && !signing, text, () =>
    setOpen(false),
  );
  if (most <= 0) return null;
  const start = () => {
    setText(amountText(most));
    clear();
    setSigning(false);
    setOpen(true);
  };
  const apply = () => {
    const read = creditFrom(text);
    if (!read.ok) return show(read.problems);
    if (!signer(db)) return setSigning(true);
    let receipt = "";
    if (
      !attempt(() => (receipt = pay.applyCredit(invoiceId, read.value)), {
        quiet: true,
        refused: () => setSigning(false),
      })
    )
      return;
    setOpen(false);
    AccessibilityInfo.announceForAccessibility(
      `Credit applied. ${formatUsd(read.value)}.`,
    );
    nav.open({ screen: "document", id: receipt });
  };
  return (
    <View
      accessible={false}
      style={[
        styles.notice,
        { backgroundColor: c.surface, borderColor: c.line },
      ]}
    >
      <Text
        style={[parts.body, parts.strong, { color: c.fg }]}
      >{`${customerName} has ${formatUsd(held)} Credit with you`}</Text>
      <Text style={[parts.small, { color: c.label }]}>
        Their money: use it only if they agree.
      </Text>
      <Button label={`Apply ${formatUsd(most)} Credit`} onPress={start} />
      <Sheet
        visible={open}
        title={signing ? SIGN_TITLE : "Apply Credit"}
        onClose={signing ? () => setOpen(false) : leave.close}
      >
        {signing ? (
          <SignatureAsk onSigned={apply} />
        ) : (
          <>
            <TextField
              label="Credit to apply (US$)"
              hint={`At most ${formatUsd(most)}.`}
              value={text}
              onChange={(t) => {
                setText(t);
                clear();
              }}
              error={error}
              keyboardType="decimal-pad"
            />
            <HowThisWorks topic="deposit-credit" />
            <Button
              primary
              label="Apply Credit and issue Receipt"
              onPress={apply}
            />
          </>
        )}
      </Sheet>
      {leave.view}
    </View>
  );
}

/**
 * On the Customer: the money held for them, each Deposit and their Credit
 * apart from what they owe, with Refund and (when they owe money) Apply
 * Credit to what they owe, which asks first.
 */
export function HeldForCustomer({
  customerId,
  customerName,
  owes,
  nav,
  onChanged,
}: {
  customerId: string;
  customerName: string;
  owes: number;
  nav: Nav;
  onChanged: (message: string) => void;
}) {
  const c = useColours();
  const pay = usePayments();
  const db = useDb();
  const [asking, setAsking] = useState(false);
  const [signing, setSigning] = useState(false);
  const held = pay.refundSources(customerId);
  if (held.length === 0) return null;
  const credit = held.find((s) => s.kind === "credit")?.held ?? 0;
  const toApply = Math.min(credit, owes);
  const apply = () => {
    if (!signer(db)) return setSigning(true);
    let ids: string[] = [];
    const refused = refusal(() => (ids = pay.applyCreditToOwing(customerId)));
    setAsking(false);
    if (refused) return onChanged(`Not applied. ${refused.message}`);
    onChanged(
      `Credit applied with ${ids.length === 1 ? 'one "Credit applied" Receipt' : `${ids.length} "Credit applied" Receipts`}.`,
    );
  };
  return (
    <Section title="Money you hold for them">
      <List>
        {held.map((s, i) => (
          <Row
            key={s.kind === "credit" ? "credit" : s.quotationId}
            first={i === 0}
            title={s.title}
            subtitle={
              s.kind === "credit"
                ? "Credit, kept for them"
                : "Deposit, held until the Invoice"
            }
            right={
              <Text style={[parts.amount, { color: c.fg }]}>
                {formatUsd(s.held)}
              </Text>
            }
            onPress={
              s.kind === "deposit"
                ? () => nav.open({ screen: "document", id: s.quotationId })
                : undefined
            }
          />
        ))}
      </List>
      <HowThisWorks topic="deposit-credit" />
      {toApply > 0 ? (
        <Button
          label={`Apply ${formatUsd(toApply)} Credit to what they owe`}
          onPress={() => (setSigning(false), setAsking(true))}
        />
      ) : null}
      <Button
        label="Refund money you hold"
        onPress={() => nav.open({ screen: "refund", customerId })}
      />
      <Sheet
        visible={asking}
        title={signing ? SIGN_TITLE : "Apply Credit to what they owe?"}
        onClose={() => setAsking(false)}
      >
        {signing ? (
          <SignatureAsk onSigned={apply} />
        ) : (
          <>
            <Text style={[parts.body, { color: c.fg }]}>
              {`Uses ${formatUsd(toApply)} of ${customerName}'s Credit on their open Invoices, oldest first.`}
            </Text>
            <Button
              primary
              label={`Apply ${formatUsd(toApply)} Credit`}
              onPress={apply}
            />
          </>
        )}
      </Sheet>
    </Section>
  );
}

const styles = StyleSheet.create({
  notice: {
    borderWidth: size.hairline,
    borderRadius: radius.r,
    padding: space.s3,
    gap: space.s2,
  },
});
