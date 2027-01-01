import { useReducer, useState } from "react";
import {
  AccessibilityInfo,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { formatUsd } from "../../core";
import type { Nav } from "../../people/screens/common";
import { longDate, longDateTime } from "../../dates";
import { TextField } from "../../ui/fields";
import { DateField, List, Row, Section } from "../../ui/forms";
import { useToday } from "../../ui/today";
import { Button, Sheet, SubTopBar, styles as parts } from "../../ui/parts";
import { useColours } from "../../ui/theme";
import { useProblems } from "../../ui/problems";
import { lineHeight, radius, size, space, type } from "../../ui/tokens";
import { openDraftAt, type Documents, type Quotation } from "..";
import { DocumentList, isBad, STATUS_WORDS, useDocuments } from "./common";
import { LinesAndTotals, PdfPart } from "./DocumentScreen";

// One Issued Quotation: its status and the User's answer, the next thing to
// do (mark it Accepted, make an Invoice from it), what was invoiced and what
// remains, its PDF, terms, lines and Revisions. Rare actions (Declined,
// Revision, taking back Accepted, Cancel) sit under the main one.

/** Makes a Revision of the Quotation, or goes on with the Draft one, opened at its lines with the steps before behind them. */
export function openRevision(d: Documents, nav: Nav, id: string) {
  openDraftAt(nav, d.revise(id), "lines");
}

type SheetKind =
  "accept" | "accept-then-invoice" | "decline" | "undo" | "cancel" | null;

export function QuotationScreen({ id, nav }: { id: string; nav: Nav }) {
  const c = useColours();
  const d = useDocuments();
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  const [sheet, setSheet] = useState<SheetKind>(null);
  const { message: problem, attempt: save } = useProblems(null);
  const q = d.quotation(id);
  const f = q.frozen;
  const today = useToday();
  const invoiced = q.invoices.some((i) => !i.draft);

  const attempt = (fn: () => void, done?: string) => {
    setSheet(null);
    if (!save(fn)) return;
    refresh();
    if (done) AccessibilityInfo.announceForAccessibility(done);
  };
  /** A Draft Invoice from it: its lines are filled in, so it opens at the check step with the steps before behind it. */
  const makeInvoice = () =>
    attempt(() => openDraftAt(nav, d.invoiceFrom(id), "check"));
  const revise = () => attempt(() => openRevision(d, nav, id));

  const facts: [string, string][] = [
    ["Issued", longDateTime(q.issuedAt)],
    ["Valid until", longDate(q.validUntil)],
  ];
  if (q.depositAsked) facts.push(["Deposit asked", formatUsd(q.depositAsked)]);
  if (q.depositHeld > 0)
    facts.push([
      "Deposit held",
      `${formatUsd(q.depositHeld)}, taken off its Invoice`,
    ]);
  if (q.leadTime) facts.push(["Lead time", q.leadTime]);

  const open =
    q.status === "issued" || q.status === "expired" || q.status === "declined";
  // One primary button: Make an Invoice only while money is left to invoice, otherwise Share PDF.
  const invoiceFirst = q.status === "accepted" && q.remaining > 0;
  return (
    <View style={styles.screen}>
      <SubTopBar title={q.number} onBack={nav.back} />
      <ScrollView contentContainerStyle={styles.main}>
        <View style={styles.head}>
          <Text style={[parts.small, { color: c.label }]}>Quotation</Text>
          <Text
            accessibilityRole="header"
            style={[styles.number, { color: c.fg }]}
          >
            {q.number}
          </Text>
          <Text
            style={[
              parts.body,
              parts.strong,
              { color: isBad(q.status) ? c.bad : c.fg },
            ]}
          >
            {`${STATUS_WORDS[q.status]} · ${formatUsd(q.total)}`}
          </Text>
          <Text
            style={[parts.body, { color: c.label }]}
          >{`${f.customer.name} · ${f.job.title}`}</Text>
          <Text style={[parts.body, { color: c.fg }]}>
            {statusLine(q, today)}
          </Text>
        </View>

        {problem ? (
          <Text
            accessibilityLiveRegion="polite"
            style={[parts.small, parts.problem, { color: c.bad }]}
          >
            {`! ${problem}`}
          </Text>
        ) : null}

        {q.status === "expired" ? (
          <View
            accessible
            style={[
              styles.notice,
              { backgroundColor: c.surface, borderColor: c.line },
            ]}
          >
            <Text
              style={[parts.body, parts.strong, { color: c.fg }]}
            >{`This Quotation expired on ${longDate(q.validUntil)}.`}</Text>
            <Text style={[parts.small, { color: c.label }]}>
              You can still mark it Accepted, or make a Revision.
            </Text>
          </View>
        ) : null}

        <View style={styles.actions}>
          {open ? (
            <>
              <Button
                primary
                label="Mark Accepted"
                onPress={() => setSheet("accept")}
              />
              <Button
                label="Make an Invoice"
                onPress={() => setSheet("accept-then-invoice")}
              />
              {q.status !== "declined" ? (
                <Button
                  label="Mark Declined"
                  onPress={() => setSheet("decline")}
                />
              ) : null}
            </>
          ) : null}
          {q.status === "accepted" ? (
            <Button
              primary={invoiceFirst}
              label="Make an Invoice"
              onPress={makeInvoice}
            />
          ) : null}
          {q.status === "accepted" && q.remaining - q.depositHeld > 0 ? (
            <Button
              label="Record Deposit"
              onPress={() =>
                nav.open({
                  screen: "payment",
                  customerId: q.customerId,
                  startsOn: { kind: "deposit", id },
                })
              }
            />
          ) : null}
          {open || (q.status === "accepted" && !invoiced) ? (
            <Button
              label={
                q.draftRevisionId
                  ? "Go on with the Draft Revision"
                  : "Make a Revision"
              }
              onPress={revise}
            />
          ) : null}
          {q.status === "accepted" && !invoiced ? (
            <Button label="Undo Accepted" onPress={() => setSheet("undo")} />
          ) : null}
          {q.status === "superseded" && q.supersededBy ? (
            <Button
              primary
              label={`Open ${q.supersededBy}`}
              onPress={() =>
                nav.open({
                  screen: "document",
                  id: q.revisions.find((r) => r.number === q.supersededBy)!.id,
                })
              }
            />
          ) : null}
        </View>

        {q.status !== "superseded" ? (
          <PdfPart id={id} number={q.number} primary={!open && !invoiceFirst} />
        ) : null}

        {q.invoices.length > 0 || q.status === "accepted" ? (
          <Section title="Invoiced from it">
            <Text style={[parts.body, { color: c.fg }]}>
              {q.remaining >= 0
                ? `Invoiced ${formatUsd(q.invoiced)} · remaining ${formatUsd(q.remaining)}`
                : `Invoiced ${formatUsd(q.invoiced)}, ${formatUsd(-q.remaining)} more than the Quotation`}
            </Text>
            {q.invoices.length > 0 ? (
              <DocumentList items={q.invoices} nav={nav} showCustomer={false} />
            ) : null}
          </Section>
        ) : null}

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

        <LinesAndTotals doc={q} />

        {q.revisions.length > 1 ? (
          <Section title="Versions">
            <List>
              {q.revisions.map((r, i) => (
                <Row
                  key={r.id}
                  first={i === 0}
                  title={r.id === id ? `${r.number} (this one)` : r.number}
                  subtitle={`${STATUS_WORDS[r.status].replace(/^[!✓] /, "")} · issued ${longDate(r.issueDate)}`}
                  onPress={
                    r.id === id
                      ? undefined
                      : () => nav.open({ screen: "document", id: r.id })
                  }
                />
              ))}
            </List>
          </Section>
        ) : null}

        {q.status !== "cancelled" && q.status !== "superseded" && !invoiced ? (
          <Button
            danger
            label="Cancel Quotation"
            onPress={() => setSheet("cancel")}
          />
        ) : null}
      </ScrollView>

      <AnswerSheet
        visible={sheet === "accept" || sheet === "accept-then-invoice"}
        q={q}
        invoiceAfter={sheet === "accept-then-invoice"}
        onClose={() => setSheet(null)}
        onDone={(date) =>
          attempt(() => {
            d.accept(id, date);
            if (sheet === "accept-then-invoice") makeInvoice();
          }, `${q.number} marked Accepted.`)
        }
      />
      <DeclineSheet
        visible={sheet === "decline"}
        q={q}
        onClose={() => setSheet(null)}
        onDone={(date) =>
          attempt(() => d.decline(id, date), `${q.number} marked Declined.`)
        }
      />
      <Sheet
        visible={sheet === "undo"}
        title="Undo Accepted?"
        onClose={() => setSheet(null)}
      >
        <Text
          style={[parts.body, { color: c.fg }]}
        >{`${q.number} goes back to waiting for an answer.`}</Text>
        <DepositMoves q={q} />
        <Button
          primary
          label="Undo Accepted"
          onPress={() =>
            attempt(
              () => d.undoAccept(id),
              `${q.number} is waiting for an answer again.`,
            )
          }
        />
      </Sheet>
      <CancelSheet
        visible={sheet === "cancel"}
        q={q}
        onClose={() => setSheet(null)}
        onDone={(reason) =>
          attempt(() => d.cancelQuotation(id, reason), `${q.number} cancelled.`)
        }
      />
    </View>
  );
}

/** Before taking back Accepted, declining or cancelling: the Deposit held on it moves to the Customer's Credit. */
function DepositMoves({ q }: { q: Quotation }) {
  const c = useColours();
  if (q.depositHeld === 0) return null;
  return (
    <View
      accessible
      style={[
        styles.notice,
        { backgroundColor: c.surface, borderColor: c.line },
      ]}
    >
      <Text
        style={[parts.body, parts.strong, { color: c.fg }]}
      >{`The ${formatUsd(q.depositHeld)} Deposit moves to Credit`}</Text>
      <Text style={[parts.small, { color: c.label }]}>
        Still their money. Use it on another Invoice, or refund it.
      </Text>
    </View>
  );
}

/** The status in a sentence: when it was answered, why it was cancelled, or what replaced it. */
function statusLine(q: Quotation, today: string): string {
  switch (q.status) {
    case "accepted":
      return `Accepted on ${longDate(q.answer!.date)}.`;
    case "declined":
      return `Declined on ${longDate(q.answer!.date)}. It can still be marked Accepted.`;
    case "cancelled":
      return `Cancelled on ${longDate(q.cancelled!.date)}: ${q.cancelled!.reason}`;
    case "superseded":
      return `Replaced by ${q.supersededBy}.`;
    case "expired":
      return `Waiting for an answer. Valid until ${longDate(q.validUntil)}.`;
    case "issued":
      return q.validUntil === today
        ? "Waiting for an answer. Valid until today."
        : `Waiting for an answer. Valid until ${longDate(q.validUntil)}.`;
  }
}

/** The day the Customer accepted: today by default, not before the issue date, never later than today. Warns after expiry. */
function AnswerSheet({
  visible,
  q,
  invoiceAfter,
  onClose,
  onDone,
}: {
  visible: boolean;
  q: Quotation;
  invoiceAfter: boolean;
  onClose: () => void;
  onDone: (date: string) => void;
}) {
  const c = useColours();
  const d = useDocuments();
  const today = useToday();
  const [date, setDate] = useState(today);
  const warning = d.acceptWarning(q.id, date);
  return (
    <Sheet
      visible={visible}
      title={
        invoiceAfter ? `Accept ${q.number} first?` : `Mark ${q.number} Accepted`
      }
      onClose={onClose}
    >
      {invoiceAfter ? (
        <Text style={[parts.body, { color: c.fg }]}>
          Mark it Accepted first. Then the Draft Invoice opens.
        </Text>
      ) : null}
      {warning ? (
        <View
          accessible
          style={[
            styles.notice,
            { backgroundColor: c.surface, borderColor: c.line },
          ]}
        >
          <Text style={[parts.body, parts.strong, { color: c.fg }]}>
            {warning}
          </Text>
        </View>
      ) : null}
      <DateField
        label="Date accepted"
        value={date}
        min={q.issueDate}
        max={today}
        onChange={setDate}
      />
      <Button
        primary
        label={
          invoiceAfter ? "Mark Accepted and make the Invoice" : "Mark Accepted"
        }
        onPress={() => onDone(date)}
      />
    </Sheet>
  );
}

function DeclineSheet({
  visible,
  q,
  onClose,
  onDone,
}: {
  visible: boolean;
  q: Quotation;
  onClose: () => void;
  onDone: (date: string) => void;
}) {
  const c = useColours();
  const today = useToday();
  const [date, setDate] = useState(today);
  return (
    <Sheet
      visible={visible}
      title={`Mark ${q.number} Declined`}
      onClose={onClose}
    >
      <Text style={[parts.body, { color: c.fg }]}>
        It stays in your records and can still be accepted later.
      </Text>
      <DepositMoves q={q} />
      <DateField
        label="Date declined"
        value={date}
        min={q.issueDate}
        max={today}
        onChange={setDate}
      />
      <Button primary label="Mark Declined" onPress={() => onDone(date)} />
    </Sheet>
  );
}

function CancelSheet({
  visible,
  q,
  onClose,
  onDone,
}: {
  visible: boolean;
  q: Quotation;
  onClose: () => void;
  onDone: (reason: string) => void;
}) {
  const c = useColours();
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | undefined>();
  return (
    <Sheet visible={visible} title={`Cancel ${q.number}?`} onClose={onClose}>
      <Text style={[parts.body, { color: c.fg }]}>
        For a Quotation issued by mistake. It stays marked Cancelled; its number
        is never used again.
      </Text>
      <DepositMoves q={q} />
      <TextField
        label="Why is it cancelled?"
        hint='For example "Sent to the wrong Customer"'
        value={reason}
        onChange={setReason}
        error={error}
      />
      <Button
        danger
        label={`Cancel ${q.number}`}
        onPress={() => {
          if (reason.trim() === "") {
            setError("Say why it is cancelled.");
            AccessibilityInfo.announceForAccessibility(
              "Not cancelled. Say why it is cancelled.",
            );
            return;
          }
          onDone(reason);
        }}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  main: { padding: space.s4, paddingBottom: space.s8, gap: space.s4 },
  head: { gap: space.s1 },
  actions: { gap: space.s2 },
  number: {
    fontSize: type.l,
    lineHeight: lineHeight(type.l),
    fontWeight: "700",
  },
  notice: {
    borderWidth: size.hairline,
    borderRadius: radius.r,
    padding: space.s3,
    gap: space.s1,
  },
});
