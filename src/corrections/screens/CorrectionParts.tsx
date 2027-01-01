import { useMemo, useState } from "react";
import { AccessibilityInfo, StyleSheet, Text, View } from "react-native";
import { formatUsd } from "../../core";
import { useDocuments } from "../../documents/screens/common";
import type { Nav } from "../../people/screens/common";
import { useDb } from "../../shell/Records";
import { longDate } from "../../dates";
import { TextField } from "../../ui/fields";
import { Button, Sheet, styles as parts } from "../../ui/parts";
import { useColours } from "../../ui/theme";
import { useProblems } from "../../ui/problems";
import { radius, size, space } from "../../ui/tokens";
import { corrections, type Corrections } from "..";
import type { Cancelled } from "../../ledger/corrections";

// Cancel and Write-off on the screens (spec section 6). Both are rare, so
// they sit at the foot of a Document's screen, under its main actions, and
// each asks first in a sheet: what will happen, or what must be undone
// first, then the reason. Cancel is the one red action.

/** Cancels and Write-offs over the open records, with the phone's clock. */
export function useCorrections(): Corrections {
  const db = useDb();
  return useMemo(() => corrections(db, Date.now), [db]);
}

/** On a Cancelled Document: when and why, and the Invoice that replaced it. */
export function CancelledNotice({
  cancelled,
  nav,
}: {
  cancelled: Cancelled;
  nav: Nav;
}) {
  const c = useColours();
  return (
    <View style={styles.group}>
      <View
        accessible
        style={[
          styles.notice,
          { backgroundColor: c.surface, borderColor: c.bad },
        ]}
      >
        <Text
          style={[parts.body, parts.strong, { color: c.bad }]}
        >{`! Cancelled on ${longDate(cancelled.date)}`}</Text>
        <Text style={[parts.body, { color: c.fg }]}>{cancelled.reason}</Text>
        <Text style={[parts.small, { color: c.label }]}>
          It stays in your records. Its number is never used again.
        </Text>
      </View>
      {cancelled.replacementId ? (
        <Button
          label={
            cancelled.replacedBy
              ? `Open ${cancelled.replacedBy}, its replacement`
              : "Go on with the replacement Draft"
          }
          onPress={() =>
            nav.open({ screen: "document", id: cancelled.replacementId! })
          }
        />
      ) : null}
    </View>
  );
}

/**
 * Asks before Cancelling: what will happen, or what must be undone first
 * (each opens the Document to undo), then why. With `replace`, an Invoice is
 * Cancelled and a Draft copy opens in its place.
 */
export function CancelSheet({
  id,
  visible,
  replace = false,
  nav,
  onClose,
  onDone,
}: {
  id: string;
  visible: boolean;
  replace?: boolean;
  nav: Nav;
  onClose: () => void;
  onDone: (draftId: string | null) => void;
}) {
  const c = useColours();
  const fix = useCorrections();
  const docs = useDocuments();
  const [reason, setReason] = useState("");
  const { message: error, attempt, show, clear } = useProblems("Not cancelled");
  if (!visible) return null;
  const check = fix.cancelCheck(id);
  const save = () => {
    if (reason.trim() === "") {
      show({ reason: "Say why it is cancelled." });
      AccessibilityInfo.announceForAccessibility(
        "Not cancelled. Say why it is cancelled.",
      );
      return;
    }
    let draft: string | null = null;
    if (
      !attempt(
        () =>
          (draft = replace
            ? fix.cancelAndReplace(id, reason)
            : (fix.cancel(id, reason), null)),
      )
    )
      return;
    setReason("");
    AccessibilityInfo.announceForAccessibility(`${check.number} cancelled.`);
    onDone(draft);
  };
  return (
    <Sheet
      visible={visible}
      title={
        replace
          ? `Cancel ${check.number} and replace it?`
          : `Cancel ${check.number}?`
      }
      onClose={onClose}
    >
      {check.blockers.length > 0 ? (
        <>
          <View
            accessible
            style={[
              styles.notice,
              { backgroundColor: c.surface, borderColor: c.bad },
            ]}
          >
            <Text
              style={[parts.body, parts.strong, { color: c.bad }]}
            >{`! ${check.number} can't be cancelled yet`}</Text>
            <Text style={[parts.small, { color: c.label }]}>
              Undo these first, then come back.
            </Text>
          </View>
          {check.blockers.map((b) => (
            <View key={b.text} style={styles.group}>
              <Text style={[parts.body, { color: c.fg }]}>{b.text}</Text>
              {b.documentId ? (
                <Button
                  label={`Open ${docs.issued(b.documentId).number}`}
                  onPress={() => {
                    onClose();
                    nav.open({ screen: "document", id: b.documentId! });
                  }}
                />
              ) : null}
            </View>
          ))}
        </>
      ) : (
        <>
          {check.effects.map((e) => (
            <Text key={e} style={[parts.body, { color: c.fg }]}>
              {e}
            </Text>
          ))}
          <Text style={[parts.small, { color: c.label }]}>
            {replace
              ? "It stays marked Cancelled, dated today. A Draft copy opens to correct and issue."
              : "It stays in your records marked Cancelled, dated today, and its number is never used again."}
          </Text>
          <TextField
            label="Why is it cancelled?"
            hint='For example "Wrong amount"'
            value={reason}
            onChange={(t) => {
              setReason(t);
              clear();
            }}
            error={error}
          />
          <Button
            danger
            label={
              replace ? "Cancel and make a new Draft" : `Cancel ${check.number}`
            }
            onPress={save}
          />
        </>
      )}
    </Sheet>
  );
}

/** Asks before writing off what is still owed: the amount, that it can be undone, and why. */
export function WriteOffSheet({
  toId,
  name,
  visible,
  onClose,
  onDone,
}: {
  toId: string;
  name: string;
  visible: boolean;
  onClose: () => void;
  onDone: () => void;
}) {
  const c = useColours();
  const fix = useCorrections();
  const [reason, setReason] = useState("");
  const { message: error, attempt, clear } = useProblems("Not written off");
  if (!visible) return null;
  const amount = fix.writeOffAmount(toId);
  const save = () => {
    if (!attempt(() => fix.writeOff(toId, reason))) return;
    setReason("");
    AccessibilityInfo.announceForAccessibility(
      `${name} closed. ${formatUsd(amount)} written off.`,
    );
    onDone();
  };
  return (
    <Sheet visible={visible} title={`Write off ${name}?`} onClose={onClose}>
      <Text
        style={[parts.body, { color: c.fg }]}
      >{`${formatUsd(amount)} is closed as never to be paid. You can undo this.`}</Text>
      <Text style={[parts.small, { color: c.label }]}>
        For a price change or a mistake, cancel and replace it instead.
      </Text>
      <TextField
        label="Why will it never be paid?"
        hint='For example "Customer left the country"'
        value={reason}
        onChange={(t) => {
          setReason(t);
          clear();
        }}
        error={error}
      />
      <Button primary label={`Write off ${formatUsd(amount)}`} onPress={save} />
    </Sheet>
  );
}

/** The Write-off standing on an Invoice or Opening balance item, with Undo, which asks first. */
export function WriteOffNotice({
  toId,
  onChanged,
}: {
  toId: string;
  onChanged: () => void;
}) {
  const c = useColours();
  const fix = useCorrections();
  const [asking, setAsking] = useState(false);
  const standing = fix.writeOffs(toId).filter((w) => w.undoneOn === null);
  if (standing.length === 0) return null;
  const total = standing.reduce((n, w) => n + w.amount, 0);
  const undo = () => {
    for (const w of standing) fix.undoWriteOff(w.id);
    setAsking(false);
    AccessibilityInfo.announceForAccessibility(
      `Write-off undone. ${formatUsd(total)} is owed again.`,
    );
    onChanged();
  };
  return (
    <View
      style={[
        styles.notice,
        { backgroundColor: c.surface, borderColor: c.line },
      ]}
    >
      <Text
        style={[parts.body, parts.strong, { color: c.fg }]}
      >{`${formatUsd(total)} written off on ${longDate(standing.at(-1)!.date)}`}</Text>
      <Text style={[parts.small, { color: c.label }]}>
        {standing.map((w) => w.reason).join(" · ")}
      </Text>
      <Button label="Undo Write-off" onPress={() => setAsking(true)} />
      <Sheet
        visible={asking}
        title="Undo the Write-off?"
        onClose={() => setAsking(false)}
      >
        <Text
          style={[parts.body, { color: c.fg }]}
        >{`${formatUsd(total)} is owed again, dated today. Undo it before you record money they pay.`}</Text>
        <Button primary label="Undo Write-off" onPress={undo} />
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: space.s2 },
  notice: {
    borderWidth: size.hairline,
    borderRadius: radius.r,
    padding: space.s3,
    gap: space.s1,
  },
});
