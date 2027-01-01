import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  AppState,
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { RestoreScreen } from "../../backup/screens/RestoreScreen";
import { untagged, type Phone } from "../../people/phones";
import { PhoneList, phoneKeys } from "../../people/screens/PhoneList";
import { useDb } from "../../shell/Records";
import { TextField } from "../../ui/fields";
import { Icon, Mark } from "../../ui/Icon";
import { Button, Covered, styles as parts } from "../../ui/parts";
import { useColours } from "../../ui/theme";
import { lineHeight, size, space, type } from "../../ui/tokens";
import { FormError, today } from "./forms";
import { useFormFocus } from "../../ui/forms";
import { hideScreensWhenLocked, phoneHasLock, unlockWithPhone } from "../lock";
import {
  finishQuickStart,
  startWithUser,
  type QuickStartStep,
} from "../quickStart";
import { refusal } from "../../core";
import { flag, setupStatus } from "../store";
import { theUser, userProblems } from "../user";

// What the app opens on: the quick start on a new install (Welcome, your name
// and number, Restore from backup, App lock), then the app itself, behind the
// App lock if chosen.

/** Away from the app for longer than this, and the App lock asks again. */
const RELOCK_AFTER_MS = 60_000;

export function Start({ children }: { children: ReactNode }) {
  const db = useDb();
  const [status, setStatus] = useState(() => setupStatus(db));
  if (status === "done") return <LockGate>{children}</LockGate>;
  return (
    <QuickStart
      started={status === "started"}
      onDone={() => setStatus("done")}
    />
  );
}

/** The step Back goes to from each quick start step. */
const STEP_BEFORE: Partial<Record<QuickStartStep, QuickStartStep>> = {
  you: "welcome",
  restore: "you",
  lock: "restore",
};

/** The quick start. Once the name and number are saved, a reopened app carries on at Restore from backup. */
function QuickStart({
  started,
  onDone,
}: {
  started: boolean;
  onDone: () => void;
}) {
  const db = useDb();
  const [step, setStep] = useState<QuickStartStep>(
    started ? "restore" : "welcome",
  );
  const [restoring, setRestoring] = useState(false);

  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      const prev = STEP_BEFORE[step];
      if (restoring || !prev) return false;
      setStep(prev);
      return true;
    });
    return () => sub.remove();
  }, [step, restoring]);

  async function skipRestore() {
    if (await phoneHasLock()) setStep("lock");
    else finish(null);
  }

  function finish(lock: boolean | null) {
    finishQuickStart(db, lock);
    onDone();
  }

  if (restoring) return <RestoreFirst onBack={() => setRestoring(false)} />;
  switch (step) {
    case "welcome":
      return <Welcome onContinue={() => setStep("you")} />;
    case "you":
      return <YourNameAndNumber onNext={() => setStep("restore")} />;
    case "restore":
      return (
        <OfferRestore
          onRestore={() => setRestoring(true)}
          onSkip={() => void skipRestore()}
        />
      );
    case "lock":
      return <OfferLock onAnswer={finish} />;
  }
}

/** A focused screen: the mark and name, a title, a line of words, then actions. */
function Focused({
  above,
  title,
  body,
  children,
}: {
  above?: ReactNode;
  title: string;
  body: string;
  children: ReactNode;
}) {
  const c = useColours();
  const insets = useSafeAreaInsets();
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
      <KeyboardAvoidingView behavior="padding" style={local.root}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={local.main}
        >
          <View style={local.mark} accessible accessibilityLabel="Mhizha">
            <Mark colour={c.brand} />
            <Text style={[local.markText, { color: c.fg }]}>Mhizha</Text>
          </View>
          {above}
          <Text
            accessibilityRole="header"
            style={[local.title, { color: c.fg }]}
          >
            {title}
          </Text>
          <Text style={[parts.body, { color: c.label }]}>{body}</Text>
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

function Welcome({ onContinue }: { onContinue: () => void }) {
  const c = useColours();
  return (
    <Focused
      above={
        <Text style={[parts.body, parts.strong, { color: c.label }]}>
          Welcome to Mhizha
        </Text>
      }
      title="Less paperwork. More building."
      body="Create Quotations, send Invoices, track Payments and manage Customers in one place. Spend less time on administration and more time getting the job done."
    >
      <View style={local.actions}>
        <Button primary label="Continue" onPress={onContinue} />
      </View>
    </Focused>
  );
}

/** The User's name and phone numbers, both needed. Prefilled when coming back to it. */
function YourNameAndNumber({ onNext }: { onNext: () => void }) {
  const db = useDb();
  const [saved] = useState(() => theUser(db));
  const [name, setName] = useState(saved?.name ?? "");
  const [phones, setPhones] = useState<Phone[]>(
    saved?.phones.length ? saved.phones : [untagged("")],
  );
  const [errors, setErrors] = useState<Record<string, string>>({});

  const clear = (...keys: string[]) =>
    setErrors((e) => {
      const left = { ...e };
      for (const k of keys) delete left[k];
      return left;
    });

  function next() {
    const found = userProblems({
      name,
      phones,
      position: "",
      signatureFileId: null,
    });
    setErrors(found);
    if (Object.keys(found).length > 0) {
      // A problem with the list as a whole shows under the first number.
      focus.showFirst({
        ...(found.phones ? { "phones.0": found.phones } : {}),
        ...found,
      });
      return;
    }
    const refused = refusal(() => startWithUser(db, { name, phones }, today()));
    if (refused) return setErrors({ form: refused.message });
    onNext();
  }
  const focus = useFormFocus(["name", ...phoneKeys(phones)], next);

  return (
    <Focused
      title="Your name and number"
      body="No account or password. Your details stay on this phone."
    >
      <TextField
        {...focus.field("name")}
        label="Your name"
        value={name}
        onChange={(t) => {
          setName(t);
          clear("name");
        }}
        error={errors.name}
        autoComplete="name"
        textContentType="name"
      />
      <PhoneList
        phones={phones}
        onChange={(next) => {
          setPhones(next);
          clear("phones", ...phoneKeys(next));
        }}
        errors={errors}
        error={errors.phones}
        autoComplete="tel"
        focus={focus.field}
      />
      <FormError text={errors.form} />
      <View style={local.actions}>
        <Button primary label="Next" onPress={next} />
      </View>
    </Focused>
  );
}

function OfferRestore({
  onRestore,
  onSkip,
}: {
  onRestore: () => void;
  onSkip: () => void;
}) {
  const c = useColours();
  return (
    <Focused
      above={<Icon name="restore" colour={c.brand} px={size.hero} />}
      title="Restore from backup"
      body="Bring back your Customers, Documents and Payments from your backup."
    >
      <View style={local.actions}>
        <Button primary label="Restore" onPress={onRestore} />
        <Button label="Skip" onPress={onSkip} />
      </View>
    </Focused>
  );
}

function OfferLock({ onAnswer }: { onAnswer: (lock: boolean) => void }) {
  const [failed, setFailed] = useState(false);
  async function lock() {
    if (await unlockWithPhone()) onAnswer(true);
    else setFailed(true);
  }
  return (
    <Focused
      title="Lock Mhizha?"
      body="Only you can open your customers and money."
    >
      <View style={local.actions}>
        <Button
          primary
          label="Lock with my phone's lock"
          onPress={() => void lock()}
        />
        <Button label="Not now" onPress={() => onAnswer(false)} />
      </View>
      <FormError
        text={
          failed
            ? "Your phone's lock was not confirmed. Try again, or tap Not now."
            : undefined
        }
      />
    </Focused>
  );
}

/** Restore from the quick start: only a name and number to replace, so it asks for the file straight away. */
function RestoreFirst({ onBack }: { onBack: () => void }) {
  const c = useColours();
  const insets = useSafeAreaInsets();
  useEffect(() => {
    const sub = BackHandler.addEventListener(
      "hardwareBackPress",
      () => (onBack(), true),
    );
    return () => sub.remove();
  }, [onBack]);
  return (
    <View
      style={[
        local.root,
        { backgroundColor: c.page, paddingBottom: insets.bottom },
      ]}
    >
      <View style={{ height: insets.top, backgroundColor: c.surface }} />
      <RestoreScreen replacing={false} onBack={onBack} />
    </View>
  );
}

function LockGate({ children }: { children: ReactNode }) {
  const db = useDb();
  const [locked, setLocked] = useState(() => flag(db, "appLock"));
  // The app opens only once first unlocked; after that the lock covers it.
  const [opened, setOpened] = useState(!locked);
  const [failed, setFailed] = useState(false);
  const leftAt = useRef<number | null>(null);
  const asking = useRef(false);

  async function unlock() {
    if (asking.current) return;
    asking.current = true;
    const ok = await unlockWithPhone();
    asking.current = false;
    setFailed(!ok);
    if (ok) {
      setLocked(false);
      setOpened(true);
    }
  }

  useEffect(() => {
    // With the App lock on, the recent-apps view and screenshots show no record.
    hideScreensWhenLocked(flag(db, "appLock"));
    if (locked) unlock();
    // Ask once on open; the button asks again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "background") leftAt.current = Date.now();
      if (state !== "active" || leftAt.current === null) return;
      const away = Date.now() - leftAt.current;
      leftAt.current = null;
      if (!asking.current && flag(db, "appLock") && away > RELOCK_AFTER_MS) {
        Keyboard.dismiss();
        setLocked(true);
        unlock();
      }
    });
    return () => sub.remove();
  });

  // The lock covers the app instead of closing it, so unlocking returns to the
  // same screen with what was typed still there.
  return (
    <View style={local.root}>
      <Covered.Provider value={locked}>
        <View
          style={[local.root, locked && local.under]}
          pointerEvents={locked ? "none" : "auto"}
          importantForAccessibility={locked ? "no-hide-descendants" : "auto"}
        >
          {opened ? children : null}
        </View>
      </Covered.Provider>
      {locked ? (
        <View style={local.cover}>
          <Focused
            title="Mhizha is locked"
            body="Unlock with your phone's screen lock."
          >
            <View style={local.actions}>
              <Button primary label="Unlock" onPress={unlock} />
            </View>
            <FormError
              text={
                failed
                  ? "Your phone's lock was not confirmed. Tap Unlock to try again."
                  : undefined
              }
            />
          </Focused>
        </View>
      ) : null}
    </View>
  );
}

const local = StyleSheet.create({
  root: { flex: 1 },
  under: { opacity: 0 },
  cover: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0 },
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
  actions: { gap: space.s2 },
});
