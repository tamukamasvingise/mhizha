import { useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { formatNumber, type DocumentType } from "../../numbers";
import { longDate, longDateTime } from "../../dates";
import { FormError, Lead } from "../../setup/screens/forms";
import { useDb, useReplaceRecords } from "../../shell/Records";
import { TextField } from "../../ui/fields";
import { List, Row, Section } from "../../ui/forms";
import { Button, SubTopBar, styles as parts } from "../../ui/parts";
import { useColours } from "../../ui/theme";
import { lineHeight, radius, size, space, type } from "../../ui/tokens";
import { openPickedBackup, pickBackupFile, restoreIo } from "../expoRestore";
import { BackupError, type BackupFile } from "../format";
import {
  bothChangedText,
  changedOnBothPhones,
  discardUnpacked,
  finishRestore,
  lastIssuedAfter,
  RESTORE_FAILED,
  RestoreFailure,
  unpackBackup,
  type BothChanged,
  type Unpacked,
} from "../restore";

// Restore (spec section 11). From the first screen of a new install, or from
// Settings, where it replaces everything: the User types RESTORE first, and
// Mhizha keeps a safety copy before replacing. Then: pick the file, type the
// password, see what the Backup holds, enter the last number of each type
// issued after it, and Restore. The ledger checks run on the restored records.

export const CONFIRM_WORD = "RESTORE";

type Phase =
  | { kind: "confirm" }
  | { kind: "pick" }
  | { kind: "password"; name: string }
  | { kind: "working"; what: string }
  | { kind: "preview"; unpacked: Unpacked; both: BothChanged | null };

const announce = (text: string) =>
  AccessibilityInfo.announceForAccessibility(text);
const pause = () => new Promise((r) => setTimeout(r, 50));

/** The Restore row in Settings. */
export function RestoreRow({ onOpen }: { onOpen: () => void }) {
  return (
    <Row
      title="Restore from a backup"
      subtitle="Replaces everything on this phone"
      onPress={onOpen}
    />
  );
}

export function RestoreScreen({
  replacing,
  onBack,
}: {
  replacing: boolean;
  onBack: () => void;
}) {
  const c = useColours();
  const db = useDb();
  const replace = useReplaceRecords();
  const io = useRef(restoreIo()).current;
  const [phase, setPhase] = useState<Phase>({
    kind: replacing ? "confirm" : "pick",
  });
  const [error, setError] = useState<string | undefined>();
  const [confirm, setConfirm] = useState("");
  const [password, setPassword] = useState("");
  const [typed, setTyped] = useState<Partial<Record<DocumentType, string>>>({});
  const [problems, setProblems] = useState<
    Partial<Record<DocumentType, string>>
  >({});
  const picked = useRef<{ backup: BackupFile; close(): void } | null>(null);
  const unpacked = useRef<Unpacked | null>(null);
  const finished = useRef(false);

  const closeFile = () => {
    picked.current?.close();
    picked.current = null;
  };
  // Leaving before Restore throws the staging away.
  useEffect(
    () => () => {
      closeFile();
      if (!finished.current) void discardUnpacked(unpacked.current, io);
    },
    [io],
  );

  function fail(e: unknown, place: string) {
    let message = RESTORE_FAILED;
    if (e instanceof BackupError || e instanceof RestoreFailure)
      message = e.message;
    else db.logError(`restore: ${place}`, e);
    setError(message);
    announce(message);
  }

  async function pick() {
    setError(undefined);
    try {
      const file = await pickBackupFile();
      if (!file) return;
      closeFile();
      picked.current = await openPickedBackup(file);
      setPassword("");
      setPhase({ kind: "password", name: file.name });
    } catch (e) {
      fail(e, "pick the file");
      setPhase({ kind: "pick" });
    }
  }

  async function open(name: string) {
    const file = picked.current;
    if (!file) return setPhase({ kind: "pick" });
    if (!password) return setError("Type the backup password.");
    setError(undefined);
    setPhase({ kind: "working", what: "Checking the password…" });
    announce("Checking the password");
    await pause();
    let key: Uint8Array;
    try {
      key = file.backup.unlock(password);
    } catch (e) {
      fail(e, "unlock");
      setPhase({ kind: "password", name });
      return;
    }
    setPhase({
      kind: "working",
      what: "Reading the backup. This can take a minute…",
    });
    try {
      const u = await unpackBackup(file.backup, key, io);
      unpacked.current = u;
      setTyped({});
      setProblems({});
      const both = changedOnBothPhones(db, u);
      setPhase({ kind: "preview", unpacked: u, both });
      announce(
        `Backup of ${u.preview.business || "your business"} from ${longDate(u.preview.backupDate)}`,
      );
      if (both) announce(bothChangedText(both));
    } catch (e) {
      fail(e, "read the backup");
      setPhase({ kind: "pick" });
    } finally {
      closeFile();
    }
  }

  async function restore(u: Unpacked) {
    const check = lastIssuedAfter(u.preview, typed);
    if (!check.ok) {
      setProblems(check.problems);
      announce("Check the numbers");
      return;
    }
    setProblems({});
    setError(undefined);
    setPhase({
      kind: "working",
      what: replacing
        ? "Keeping a copy of your records, then restoring…"
        : "Restoring…",
    });
    announce("Restoring");
    await pause();
    const done = await finishRestore({
      unpacked: u,
      lastIssued: check.lastIssued,
      current: db,
      io,
    });
    finished.current = true;
    unpacked.current = null;
    if (done.ok)
      return replace({ ok: true, db: done.db, upgraded: null }, done.checks);
    if (done.db === db) {
      // Nothing on the phone changed.
      finished.current = false;
      setError(done.message);
      announce(done.message);
      setPhase({ kind: "pick" });
      return;
    }
    replace(
      done.db
        ? { ok: true, db: done.db, upgraded: null }
        : { ok: false, problem: "failed", message: done.message, db: null },
      null,
    );
  }

  function stop() {
    void discardUnpacked(unpacked.current, io);
    unpacked.current = null;
    closeFile();
    onBack();
  }

  return (
    <>
      <SubTopBar title="Restore from a backup" onBack={stop} />
      <KeyboardAvoidingView behavior="padding" style={local.root}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={local.main}
        >
          {phase.kind === "confirm" ? (
            <>
              <Lead>
                {`This replaces everything on this phone. A copy of what's here is kept first.`}
              </Lead>
              <TextField
                label={`Type ${CONFIRM_WORD} to go on`}
                value={confirm}
                onChange={setConfirm}
                autoCapitalize="characters"
                autoCorrect={false}
                error={error}
              />
              <Button
                primary
                label="Confirm RESTORE"
                onPress={() => {
                  if (confirm.trim() !== CONFIRM_WORD) {
                    const m = `Type ${CONFIRM_WORD} in capital letters to go on.`;
                    setError(m);
                    announce(m);
                    return;
                  }
                  setError(undefined);
                  setPhase({ kind: "pick" });
                }}
              />
            </>
          ) : null}

          {phase.kind === "pick" ? (
            <>
              <Lead>
                {`Its name starts with "Mhizha backup". Look in Drive, WhatsApp or Downloads.`}
              </Lead>
              <FormError text={error} />
              <Button primary label="Pick the backup file" onPress={pick} />
            </>
          ) : null}

          {phase.kind === "password" ? (
            <>
              <List>
                <Row first title="Backup file" subtitle={phase.name} />
              </List>
              <TextField
                label="Backup password"
                hint="The password you chose for backups"
                value={password}
                onChange={setPassword}
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
                autoFocus
                error={error}
              />
              <Button
                primary
                label="Open the backup"
                onPress={() => open(phase.name)}
              />
              <Button label="Pick another file" onPress={pick} />
            </>
          ) : null}

          {phase.kind === "working" ? (
            <View
              accessible
              accessibilityLiveRegion="polite"
              style={local.working}
            >
              <ActivityIndicator color={c.label} />
              <Text style={[parts.body, { color: c.fg }]}>{phase.what}</Text>
            </View>
          ) : null}

          {phase.kind === "preview" ? (
            <Preview
              unpacked={phase.unpacked}
              both={phase.both}
              replacing={replacing}
              typed={typed}
              problems={problems}
              onType={(t, v) => setTyped((x) => ({ ...x, [t]: v }))}
              onRestore={() => restore(phase.unpacked)}
              onStop={stop}
            />
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </>
  );
}

function Preview({
  unpacked: { preview: p },
  both,
  replacing,
  typed,
  problems,
  onType,
  onRestore,
  onStop,
}: {
  unpacked: Unpacked;
  both: BothChanged | null;
  replacing: boolean;
  typed: Partial<Record<DocumentType, string>>;
  problems: Partial<Record<DocumentType, string>>;
  onType: (t: DocumentType, v: string) => void;
  onRestore: () => void;
  onStop: () => void;
}) {
  const c = useColours();
  return (
    <>
      <View
        style={[
          local.card,
          { backgroundColor: c.surface, borderColor: c.line },
        ]}
      >
        <Text accessibilityRole="header" style={[local.title, { color: c.fg }]}>
          {p.business || "Business name not set"}
        </Text>
        <Text
          style={[parts.body, { color: c.label }]}
        >{`Backup made ${longDateTime(p.madeAt)}`}</Text>
      </View>
      {both ? (
        <View
          accessible
          style={[
            local.card,
            { backgroundColor: c.surface, borderColor: c.line },
          ]}
        >
          <Text
            accessibilityRole="header"
            style={[parts.body, { color: c.fg, fontWeight: "700" }]}
          >
            Changed on two phones
          </Text>
          <Text style={[parts.body, { color: c.fg }]}>
            {bothChangedText(both)}
          </Text>
        </View>
      ) : null}
      <Section title="In the backup">
        <List>
          <Row first title="Customers" right={<Count n={p.customers} />} />
          <Row title="Documents" right={<Count n={p.documents} />} />
          {p.lastNumbers.map((l) => (
            <Row
              key={l.type}
              title={`Last of ${l.name}`}
              right={<Count text={l.shown} />}
            />
          ))}
        </List>
      </Section>
      <Section
        title={`Did you issue any Documents after ${longDate(p.backupDate)}?`}
      >
        <Lead>
          Enter the last number of each type you issued, so none is used twice.
          Leave blank if none.
        </Lead>
        {p.lastNumbers.map((l) => (
          <TextField
            key={l.type}
            label={`Last ${l.name.replace(/s$/, "")} you issued`}
            hint={
              l.last == null
                ? `None in the backup. The first is ${formatNumber(l.prefix, l.firstAfter)}.`
                : `${l.shown} is in the backup.`
            }
            value={typed[l.type] ?? ""}
            onChange={(v) => onType(l.type, v)}
            keyboardType="number-pad"
            autoCorrect={false}
            error={problems[l.type]}
          />
        ))}
      </Section>
      <Button
        primary
        label={replacing ? "Replace my records and restore" : "Restore"}
        onPress={onRestore}
      />
      <Button
        label={replacing ? "Stop and keep my records" : "Back"}
        onPress={onStop}
      />
    </>
  );
}

function Count({ n, text }: { n?: number; text?: string }) {
  const c = useColours();
  return (
    <Text style={[parts.body, { color: c.fg, fontVariant: ["tabular-nums"] }]}>
      {text ?? String(n)}
    </Text>
  );
}

const local = StyleSheet.create({
  root: { flex: 1 },
  main: { padding: space.s4, gap: space.s4 },
  working: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.s3,
    minHeight: size.touch,
  },
  card: {
    borderWidth: size.hairline,
    borderRadius: radius.r,
    padding: space.s3,
    gap: space.s2,
  },
  title: {
    fontSize: type.l,
    lineHeight: lineHeight(type.l),
    fontWeight: "700",
  },
});
