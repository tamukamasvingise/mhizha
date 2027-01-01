import { useEffect, useState } from "react";
import {
  AccessibilityInfo,
  AppState,
  ActivityIndicator,
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { longDate, todayAt } from "../../dates";
import { FormError, Lead } from "../../setup/screens/forms";
import { phoneHasLock, unlockWithPhone } from "../../setup/lock";
import { useDb } from "../../shell/Records";
import { TextField } from "../../ui/fields";
import { List, Row, Section, useFormFocus } from "../../ui/forms";
import { Button, SubTopBar, styles as parts } from "../../ui/parts";
import { useColours } from "../../ui/theme";
import { lineHeight, radius, size, space, type } from "../../ui/tokens";
import {
  backupLine,
  backupStatus,
  type BackupStatus,
  BackupFailure,
  BACKUP_FAILED,
  PASSWORD_MIN,
  passwordProblem,
  recordBackupAnswer,
} from "..";
import { useReminderPermission } from "../../reminders/screens/Reminders";
import { RestoreRow } from "./RestoreScreen";
import {
  backupPassword,
  copyBackupIfDue,
  deleteBackupFile,
  hasBackupPassword,
  pickCopyFolder,
  setBackupPassword,
  shareBackup,
} from "../expo";
import {
  chooseFolder,
  copyLine,
  copyState,
  KEEP_COPIES,
  stopCopies,
} from "../copies";

// Settings > Back up (spec section 11): the first time, the backup password
// typed twice; then Back up makes the file and opens the Share menu, and asks
// "Did you save the backup somewhere safe?". Below, the password can be shown
// after the phone's lock, and changed for new Backups.

type Phase =
  | { kind: "loading" }
  | { kind: "ready" }
  | { kind: "working"; what: string }
  | { kind: "ask"; madeAt: number }
  | { kind: "saved"; madeAt: number }
  | { kind: "not-saved" }
  | { kind: "failed"; message: string };

const announce = (text: string) =>
  AccessibilityInfo.announceForAccessibility(text);

/** The Back up and Restore rows in Settings › This phone, under the App lock. */
export function BackupRows({
  onOpen,
  onRestore,
}: {
  onOpen: () => void;
  onRestore: () => void;
}) {
  const db = useDb();
  return (
    <>
      <Row
        title="Back up"
        subtitle={backupLine(backupStatus(db), copyState(db))}
        onPress={onOpen}
      />
      <RestoreRow onOpen={onRestore} />
    </>
  );
}

export function BackupScreen({ onBack }: { onBack: () => void }) {
  const reminders = useReminderPermission();
  const c = useColours();
  const db = useDb();
  const [phase, setPhase] = useState<Phase>({ kind: "loading" });
  const [hasPassword, setHasPassword] = useState(false);
  const [first, setFirst] = useState("");
  const [second, setSecond] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [status, setStatus] = useState(() => backupStatus(db));

  useEffect(() => {
    // Nothing can be mid-way on opening: a file left by a Backup cut short goes.
    deleteBackupFile(db);
    hasBackupPassword()
      .then((has) => {
        setHasPassword(has);
        setPhase({ kind: "ready" });
      })
      .catch((e: unknown) => {
        db.logError("backup: read the password", e);
        setPhase({ kind: "failed", message: BACKUP_FAILED.other });
      });
    return () => deleteBackupFile(db);
  }, [db]);

  async function backUp() {
    setError(undefined);
    try {
      if (!hasPassword) {
        const problem = passwordProblem(first, second);
        if (problem) {
          setError(problem);
          announce(problem);
          return;
        }
        setPhase({
          kind: "working",
          what: "Locking backups with your password…",
        });
        await setBackupPassword(first);
        setHasPassword(true);
        setFirst("");
        setSecond("");
      }
      setPhase({ kind: "working", what: "Making the backup…" });
      announce("Making the backup");
      const madeAt = await shareBackup(db);
      setPhase({ kind: "ask", madeAt });
      announce("Did you save the backup somewhere safe?");
    } catch (e) {
      const message =
        e instanceof BackupFailure ? e.message : BACKUP_FAILED.other;
      if (!(e instanceof BackupFailure)) db.logError("backup", e);
      setPhase({ kind: "failed", message });
      announce(message);
    }
  }

  function answer(saved: boolean, madeAt: number) {
    recordBackupAnswer(db, saved, madeAt);
    // The weekly Backup reminder now counts from this Backup.
    reminders.remindersChanged();
    deleteBackupFile(db);
    setStatus(backupStatus(db));
    setPhase(saved ? { kind: "saved", madeAt } : { kind: "not-saved" });
    announce(saved ? "Backed up" : "Not backed up");
  }

  const busy = phase.kind === "working" || phase.kind === "loading";
  // Next goes to "Type it again", whose Done makes the backup.
  const focus = useFormFocus(["first", "second"], () => void backUp());
  const showButton =
    phase.kind === "ready" ||
    phase.kind === "not-saved" ||
    phase.kind === "failed" ||
    phase.kind === "saved";
  const buttonLabel =
    phase.kind === "ready"
      ? "Make the backup"
      : phase.kind === "saved"
        ? "Back up again"
        : "Try again";

  return (
    <>
      <SubTopBar title="Back up" onBack={onBack} />
      <KeyboardAvoidingView behavior="padding" style={local.root}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={local.main}
        >
          <Lead>
            One file of all your records, locked with your password. Mhizha
            keeps no copy.
          </Lead>
          {/* Once answered, the card below says it; the status row would repeat it. */}
          {phase.kind === "saved" || phase.kind === "not-saved" ? null : (
            <List>
              <Row
                first
                title={
                  status.saved === false || !status.lastBackup
                    ? "Not backed up"
                    : "Backed up"
                }
                subtitle={statusLine(status)}
              />
            </List>
          )}

          {phase.kind === "ready" && !hasPassword ? (
            <Section title="Choose a backup password">
              <Text style={[parts.body, { color: c.fg }]}>
                {`You need it to restore. It can't be recovered, so write it down.`}
              </Text>
              <TextField
                {...focus.field("first")}
                label="Backup password"
                hint="At least 8 characters"
                value={first}
                onChange={setFirst}
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
                error={first.length < PASSWORD_MIN ? error : undefined}
              />
              <TextField
                {...focus.field("second")}
                label="Type it again"
                value={second}
                onChange={setSecond}
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
                error={first.length < PASSWORD_MIN ? undefined : error}
              />
            </Section>
          ) : null}

          {phase.kind === "working" || phase.kind === "loading" ? (
            <View
              accessible
              accessibilityLiveRegion="polite"
              style={local.working}
            >
              <ActivityIndicator color={c.label} />
              <Text style={[parts.body, { color: c.fg }]}>
                {phase.kind === "working" ? phase.what : "Opening…"}
              </Text>
            </View>
          ) : null}

          {phase.kind === "ask" ? (
            <View
              style={[
                local.card,
                { backgroundColor: c.surface, borderColor: c.line },
              ]}
            >
              <Text
                accessibilityRole="header"
                style={[local.title, { color: c.fg }]}
              >
                Did you save the backup somewhere safe?
              </Text>
              <Text
                style={[parts.small, { color: c.label }]}
              >{`Mhizha can't see where the file went, so tell it.`}</Text>
              <Button
                primary
                label="Yes, it's saved"
                onPress={() => answer(true, phase.madeAt)}
              />
              <Button label="No" onPress={() => answer(false, phase.madeAt)} />
            </View>
          ) : null}

          {phase.kind === "saved" ? (
            <View
              accessibilityLiveRegion="polite"
              style={[
                local.card,
                { backgroundColor: c.surface, borderColor: c.line },
              ]}
            >
              <Text style={[local.title, { color: c.fg }]}>
                ✓ Backed up on {longDate(todayAt(phase.madeAt))}
              </Text>
              <Text style={[parts.small, { color: c.label }]}>
                You only need the newest backup.
              </Text>
            </View>
          ) : null}

          {phase.kind === "not-saved" ? (
            <View
              accessibilityLiveRegion="polite"
              style={[
                local.card,
                { backgroundColor: c.surface, borderColor: c.line },
              ]}
            >
              <Text style={[local.title, { color: c.fg }]}>Not backed up</Text>
              <Text style={[parts.small, { color: c.label }]}>
                Nothing was kept. Tap Try again and save the file this time.
              </Text>
            </View>
          ) : null}

          {phase.kind === "failed" ? <FormError text={phase.message} /> : null}

          {showButton && !busy ? (
            <Button primary label={buttonLabel} onPress={backUp} />
          ) : null}

          {hasPassword && phase.kind !== "working" ? (
            <CopiesSection onCopied={() => setStatus(backupStatus(db))} />
          ) : null}

          {hasPassword && phase.kind !== "working" ? <PasswordSection /> : null}
        </ScrollView>
      </KeyboardAvoidingView>
      {reminders.sheet}
    </>
  );
}

/**
 * Copies to a folder: once Mhizha opens, and each time it is left, a copy of
 * the latest Backup goes to the folder the User picked if one is due (after
 * changes, at most once a day). Used once, in the shell.
 */
export function useKeepBackupsCopied(): void {
  const db = useDb();
  useEffect(() => {
    // A little after opening, so the first screen is not slowed.
    const soon = setTimeout(() => void copyBackupIfDue(db), 5000);
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "background") void copyBackupIfDue(db);
    });
    return () => {
      clearTimeout(soon);
      sub.remove();
    };
  }, [db]);
}

/** The folder for copies: pick it once, see when the last copy was made, pick again or stop. */
function CopiesSection({ onCopied }: { onCopied: () => void }) {
  const c = useColours();
  const db = useDb();
  const [state, setState] = useState(() => copyState(db));
  const [working, setWorking] = useState(false);
  const [note, setNote] = useState("");

  async function pick() {
    setNote("");
    let picked: { address: string; name: string } | null;
    try {
      picked = await pickCopyFolder();
    } catch (e) {
      db.logError("backup: pick a folder", e);
      setNote(
        "Could not open that folder. Try again, or send a problem report.",
      );
      return;
    }
    if (!picked) return;
    chooseFolder(db, picked.address, picked.name);
    setState(copyState(db));
    setWorking(true);
    announce("Making a copy");
    const result = await copyBackupIfDue(db);
    setWorking(false);
    setState(copyState(db));
    onCopied();
    const said = result === "made" ? "Copy made" : copyLine(copyState(db));
    setNote(result === "made" ? "✓ Copy made." : "");
    announce(said);
  }

  function stop() {
    stopCopies(db);
    setState(copyState(db));
    setNote(
      "Copies stopped. The copies already in the folder are still there.",
    );
    announce("Copies stopped");
  }

  return (
    <Section title="Copies to a folder">
      <Text style={[parts.small, { color: c.label }]}>
        Pick a folder on a memory card, or a cloud folder.
      </Text>
      <Text style={[parts.small, { color: c.label }]}>
        After changes, Mhizha copies the backup there once a day.
      </Text>
      <Text
        style={[parts.small, { color: c.label }]}
      >{`It keeps the last ${KEEP_COPIES} copies.`}</Text>
      {state.folder ? (
        <List>
          <Row
            first
            title={state.folderName ?? "The folder you picked"}
            subtitle={copyLine(state)}
          />
          <Row title="Pick another folder" onPress={pick} />
          <Row
            title="Stop copies"
            subtitle="The copies already there stay"
            onPress={stop}
          />
        </List>
      ) : null}
      {working ? (
        <View accessible accessibilityLiveRegion="polite" style={local.working}>
          <ActivityIndicator color={c.label} />
          <Text style={[parts.body, { color: c.fg }]}>Making a copy…</Text>
        </View>
      ) : state.folder ? null : (
        <Button label="Pick a folder" onPress={pick} />
      )}
      <Text
        accessibilityLiveRegion="polite"
        style={[
          parts.small,
          { color: state.problem === "gone" ? c.bad : c.label },
        ]}
      >
        {note}
      </Text>
    </Section>
  );
}

/** Show the backup password after the phone's lock, or change it for new Backups. */
function PasswordSection() {
  const c = useColours();
  const db = useDb();
  const [shown, setShown] = useState<string | null>(null);
  const [changing, setChanging] = useState(false);
  const [first, setFirst] = useState("");
  const [second, setSecond] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  /** The phone's lock first, if the phone has one. */
  async function unlocked(): Promise<boolean> {
    if (!(await phoneHasLock())) return true;
    if (await unlockWithPhone()) return true;
    setNote("Your phone's lock was not confirmed.");
    return false;
  }

  async function show() {
    setNote("");
    if (shown !== null) return setShown(null);
    if (!(await unlocked())) return;
    try {
      setShown((await backupPassword()) ?? "");
    } catch (e) {
      db.logError("backup: read the password", e);
      setNote(
        "Mhizha could not read the password. Try again, or send a problem report.",
      );
    }
  }

  async function startChange() {
    setNote("");
    if (await unlocked()) setChanging(true);
  }

  // Next goes to "Type it again", whose Done saves the password.
  const focus = useFormFocus(["first", "second"], () => void saveChange());
  async function saveChange() {
    const problem = passwordProblem(first, second);
    setError(problem ?? undefined);
    if (problem) return;
    setSaving(true);
    try {
      await setBackupPassword(first);
      setChanging(false);
      setShown(null);
      setFirst("");
      setSecond("");
      setNote("✓ Password changed. Older backups still open with the old one.");
    } catch (e) {
      db.logError("backup: change the password", e);
      setError(
        "Mhizha could not save the password. Try again, or send a problem report.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Section title="Backup password">
      <List>
        <Row
          first
          title={
            shown !== null
              ? "Hide the backup password"
              : "Show the backup password"
          }
          subtitle={shown !== null ? shown : "After your phone’s lock"}
          onPress={show}
        />
        {changing ? null : (
          <Row
            title="Change the backup password"
            subtitle="For new backups only"
            onPress={startChange}
          />
        )}
      </List>
      {changing ? (
        <View style={local.form}>
          <Text style={[parts.small, { color: c.label }]}>
            Older backups still open with the old password, so keep it too.
          </Text>
          <TextField
            {...focus.field("first")}
            label="New backup password"
            hint="At least 8 characters"
            value={first}
            onChange={setFirst}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
          />
          <TextField
            {...focus.field("second")}
            label="Type it again"
            value={second}
            onChange={setSecond}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            error={error}
          />
          {saving ? (
            <View
              accessible
              accessibilityLiveRegion="polite"
              style={local.working}
            >
              <ActivityIndicator color={c.label} />
              <Text style={[parts.body, { color: c.fg }]}>
                Saving the password…
              </Text>
            </View>
          ) : (
            <>
              <Button primary label="Save password" onPress={saveChange} />
              <Button
                label="Keep the old password"
                onPress={() => (setChanging(false), setError(undefined))}
              />
            </>
          )}
        </View>
      ) : null}
      <Text
        accessibilityLiveRegion="polite"
        style={[parts.small, { color: c.label }]}
      >
        {note}
      </Text>
    </Section>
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
    gap: space.s3,
  },
  title: {
    fontSize: type.m,
    lineHeight: lineHeight(type.m),
    fontWeight: "600",
  },
  form: { gap: space.s3 },
});

/** Under the status row: when the last backup was, or what to do; never the row's own words again. */
function statusLine(s: BackupStatus): string {
  if (s.lastBackup) return `Last backup ${longDate(s.lastBackup)}`;
  return "Make your first backup below.";
}
