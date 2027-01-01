import { useEffect, useState, type ReactNode } from "react";
import {
  AccessibilityInfo,
  Image,
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useDb } from "../../shell/Records";
import type { SettingsPage } from "../../navigation";
import { HowThisWorks } from "../../help/HowThisWorks";
import type { HowTopicId } from "../../help/help";
import { Toggle } from "../../ui/fields";
import { Icon } from "../../ui/Icon";
import {
  Button,
  Sheet,
  SubTopBar,
  Tappable,
  styles as parts,
} from "../../ui/parts";
import { useColours } from "../../ui/theme";
import { lineHeight, radius, size, space, type } from "../../ui/tokens";
import { longDate } from "../../dates";
import { BRAND_COLOURS } from "../colour";
import { fileUri } from "../files";
import {
  BusinessForm,
  FormError,
  Lead,
  LogoPicker,
  LookForm,
  NumbersForm,
  PaymentForm,
  PeriodForm,
  SalesForm,
  StartForm,
  ValidityForm,
  YouForm,
  today,
  useSetupForm,
  type SetupForm,
} from "./forms";
import { openingBalances } from "../../opening";
import { OpeningBalancesForm } from "../../opening/screens/OpeningParts";
import { salesBlank } from "../../opening/openingForm";
import { hideScreensWhenLocked, phoneHasLock, unlockWithPhone } from "../lock";
import { periodLabel } from "../period";
import {
  hasPaymentDetails,
  needsOpeningQuestion,
  notFinishedLine,
} from "../finishing";
import {
  businessDetails,
  periodSetting,
  paymentDueDays,
  quotationValidDays,
  startDate,
  startDateLocked,
  flag,
  setFlag,
} from "../store";
import { formatNumber, numbers as documentNumbers } from "../../numbers";
import { useAskBeforeLeaving } from "../../ui/leave";
import { theUser } from "../user";

// Settings in five groups (You, Your business, Documents, Records, This phone)
// and the short pages they open. Every silent default can be changed here.

function Section({
  title,
  note,
  children,
}: {
  title: string;
  note?: string | null;
  children: ReactNode;
}) {
  const c = useColours();
  return (
    <View style={local.section}>
      <Text
        accessibilityRole="header"
        style={[local.sectionTitle, { color: c.label }]}
      >
        {title}
      </Text>
      <View
        style={[
          local.list,
          { borderColor: c.line, backgroundColor: c.surface },
        ]}
      >
        {children}
      </View>
      {note ? (
        <Text style={[parts.small, { color: c.label }]}>{note}</Text>
      ) : null}
    </View>
  );
}

function Row({
  title,
  sub,
  onPress,
  first,
  lead,
}: {
  title: string;
  sub: string;
  onPress: () => void;
  first?: boolean;
  lead?: ReactNode;
}) {
  const c = useColours();
  return (
    <Tappable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={sub}
      onPress={onPress}
      style={({ pressed }) => [
        local.item,
        local.rowItem,
        !first && { borderTopWidth: size.hairline, borderTopColor: c.line },
        pressed && { backgroundColor: c.tint },
      ]}
    >
      {lead}
      <View style={local.rowText}>
        <Text style={[local.itemTitle, { color: c.fg }]}>{title}</Text>
        <Text style={[parts.small, { color: c.label }]}>{sub}</Text>
      </View>
      <Icon name="next" colour={c.label} px={size.iconS} />
    </Tappable>
  );
}

/** The five groups of Settings. Re-read each time Settings is shown. The Price list, Payment methods and Backup rows come from their own screens. */
export function SettingsGroups({
  onOpen,
  documentRows,
  phoneRows,
}: {
  onOpen: (page: SettingsPage) => void;
  documentRows: ReactNode;
  phoneRows: ReactNode;
}) {
  const c = useColours();
  const db = useDb();
  const b = businessDetails(db);
  const you = theUser(db);
  const logo = b?.logoFileId ? fileUri(db, b.logoFileId) : null;
  const numbers = documentNumbers(db)
    .counters()
    .map((c) => formatNumber(c.prefix, c.next))
    .join(", ");
  const colour =
    BRAND_COLOURS.find((x) => x.hex === b?.brandColour)?.name ??
    "Your own colour";
  const days = quotationValidDays(db);
  const dueDays = paymentDueDays(db);
  return (
    <>
      <Section title="You">
        <Row
          first
          title={you?.name || "Your profile"}
          sub={you?.position || "Name, phone, position and signature"}
          onPress={() => onOpen("you")}
        />
      </Section>
      <Section title="Your business" note={notFinishedLine(db)}>
        <Row
          first
          title="Name and logo"
          sub={b?.name ?? "Not set up yet"}
          onPress={() => onOpen("name")}
          lead={
            logo ? (
              <View style={[local.logo, { borderColor: c.line }]}>
                <Image
                  source={{ uri: logo }}
                  style={local.logoImage}
                  resizeMode="contain"
                  accessibilityLabel="Your logo"
                />
              </View>
            ) : null
          }
        />
        <Row
          title="Contact and address"
          sub={
            flag(db, "businessSetUp") && b
              ? [b.address.suburb, b.address.city]
                  .filter((x) => x.trim())
                  .join(", ") || "Saved"
              : "Not set up yet"
          }
          onPress={() => onOpen("contact")}
        />
        <Row
          title="Look"
          sub={`${colour}, ${b?.font ?? "Inter"}`}
          onPress={() => onOpen("look")}
        />
        <Row
          title="How Customers pay you"
          sub={
            hasPaymentDetails(b)
              ? [b!.bankName, b!.mobileMoney]
                  .filter((x) => x.trim())
                  .join(", ") || "Bank details saved"
              : "None yet"
          }
          onPress={() => onOpen("payment")}
        />
      </Section>
      <Section title="Documents">
        <Row
          first
          title="Document numbers"
          sub={`Next: ${numbers}`}
          onPress={() => onOpen("numbers")}
        />
        <View style={{ borderTopWidth: size.hairline, borderTopColor: c.line }}>
          {documentRows}
        </View>
        <Row
          title="Quotations are valid for"
          sub={days === 1 ? "1 day" : `${days} days`}
          onPress={() => onOpen("validity")}
        />
        <Row
          title="Payment due after"
          sub={
            dueDays === 0
              ? "The issue date"
              : dueDays === 1
                ? "1 day"
                : `${dueDays} days`
          }
          onPress={() => onOpen("validity")}
        />
      </Section>
      <Section title="Records">
        <Row
          first
          title="Start date"
          sub={longDate(startDate(db))}
          onPress={() => onOpen("start")}
        />
        <Row
          title="Accounting period"
          sub={periodLabel(periodSetting(db, today()))}
          onPress={() => onOpen("period")}
        />
        <Row
          title="Opening balances"
          sub={openingCount(db)}
          onPress={() => onOpen("opening")}
        />
        <Row
          title="Sales before your Start date"
          sub={`${salesBlank(db) ? "Not entered" : "Entered"}. Used only for the VAT warning.`}
          onPress={() => onOpen("presales")}
        />
      </Section>
      <Section title="This phone">
        <AppLockSwitch />
        {phoneRows}
      </Section>
    </>
  );
}

function openingCount(db: ReturnType<typeof useDb>): string {
  const n = openingBalances(db, Date.now).all().length;
  return n === 0
    ? "None on your Start date"
    : n === 1
      ? "1 on your Start date"
      : `${n} on your Start date`;
}

function AppLockSwitch() {
  const c = useColours();
  const db = useDb();
  const [on, setOn] = useState(() => flag(db, "appLock"));
  const [hasLock, setHasLock] = useState<boolean | null>(null);
  const [note, setNote] = useState("");
  useEffect(() => {
    phoneHasLock().then(setHasLock);
  }, []);

  // The note line shows only once there is something to say, so the row is no taller than its text.
  const say = (text: string) => {
    setNote(text);
    AccessibilityInfo.announceForAccessibility(text);
  };

  async function change(next: boolean) {
    if (next && !(await unlockWithPhone())) {
      say("Your phone's lock was not confirmed, so Mhizha is not locked.");
      return;
    }
    setFlag(db, "appLock", next);
    setFlag(db, "appLockAsked", true);
    hideScreensWhenLocked(next);
    setOn(next);
    say(
      next
        ? "Mhizha now asks for your phone’s lock when it opens."
        : "Mhizha no longer asks for your phone’s lock.",
    );
  }

  return (
    <View style={local.item}>
      {hasLock === false && !on ? (
        <View accessible>
          <Text
            style={[local.itemTitle, { color: c.fg }]}
          >{`Lock with the phone's screen lock`}</Text>
          <Text style={[parts.small, { color: c.label }]}>
            Your phone has no screen lock. Set one up first.
          </Text>
        </View>
      ) : (
        <>
          <Toggle
            label="Lock with the phone's screen lock"
            value={on}
            onChange={change}
          />
          <Text style={[parts.small, { color: c.label }]}>
            So nobody holding your phone can open your records.
          </Text>
        </>
      )}
      {note ? (
        <Text style={[parts.small, { color: c.label }]}>{note}</Text>
      ) : null}
    </View>
  );
}

function titleOf(page: SettingsPage, setUp: boolean): string {
  switch (page) {
    case "business":
      return setUp ? "Your business" : "Set up your Business";
    case "name":
      return "Name and logo";
    case "contact":
      return "Contact and address";
    case "you":
      return "Your profile";
    case "look":
      return "Logo and colours";
    case "payment":
      return "How Customers pay you";
    case "numbers":
      return "Document numbers";
    case "validity":
      return "Quotations and Invoices";
    case "start":
      return "Start date";
    case "period":
      return "Accounting period";
    case "opening":
      return "Opening balances";
    case "presales":
      return "Sales before your Start date";
  }
}

/** The grey line under each page's title; none where the title says it. */
const PAGE_LEADS: Record<SettingsPage, string | null> = {
  business: "Your business name and phone, as customers know them.",
  name: "Printed on your Documents. Issued Documents keep what they had.",
  contact: "Printed under your name on your Documents.",
  you: "Your name and signature go on the Documents you issue.",
  look: "Your logo, colour and font on your Documents.",
  payment: "Printed on your Invoices so customers know how to pay.",
  numbers: "Carry on from your last numbers, if you have them.",
  validity: null,
  start: "The day your records in Mhizha begin.",
  period: "You review your records at the end of each period.",
  opening: "Money customers owed you, or you held for them, at the start.",
  presales: "Your sales each month for the last year, for the VAT limit.",
};

/** The How this works topic a page links to, below its lead. */
const PAGE_TOPICS: Partial<Record<SettingsPage, HowTopicId>> = {
  start: "start-date",
  opening: "opening-balances",
  presales: "sales-before",
};

function PageBody({ page, form }: { page: SettingsPage; form: SetupForm }) {
  if (page === "business") return <BusinessForm form={form} part="setup" />;
  if (page === "name") return <BusinessForm form={form} part="name" />;
  if (page === "contact") return <BusinessForm form={form} part="contact" />;
  if (page === "you") return <YouForm form={form} />;
  if (page === "look")
    return (
      <>
        <LogoPicker form={form} />
        <LookForm form={form} />
      </>
    );
  if (page === "payment") return <PaymentForm form={form} />;
  if (page === "validity") return <ValidityForm form={form} />;
  if (page === "numbers") return <NumbersForm form={form} />;
  if (page === "start") return <StartForm form={form} />;
  if (page === "opening") return <OpeningBalancesForm />;
  if (page === "presales") return <SalesForm form={form} />;
  return <PeriodForm form={form} afterSetup />;
}

/**
 * One Settings page: a lead, its fields, then Save and "✓ Saved". `onOpen`
 * opens another page in its place, as "Yes, add them" opens Opening balances
 * after the Business is first set up.
 */
export function SettingsPageScreen({
  page,
  onBack,
  onOpen,
}: {
  page: SettingsPage;
  onBack: () => void;
  onOpen: (page: SettingsPage) => void;
}) {
  const c = useColours();
  const db = useDb();
  const form = useSetupForm(db);
  form.done.current = () => save();
  const [saved, setSaved] = useState(false);
  const [setUp] = useState(() => flag(db, "businessSetUp"));
  const [asking, setAsking] = useState(false);
  const [fixed] = useState(
    () => page === "opening" || (page === "start" && startDateLocked(db)),
  );
  const { business, numbers, start, period, sales, user, validDays } = form;
  const leave = useAskBeforeLeaving(
    { business, numbers, start, period, sales, user, validDays },
    onBack,
  );
  function save() {
    setSaved(false);
    if (form.moreRef.current && !form.moreRef.current.ready()) return;
    if (!form.commit(page)) return;
    setSaved(true);
    leave.saved();
    if ((page === "business" || page === "contact") && needsOpeningQuestion(db))
      setAsking(true);
  }
  const answer = (yes: boolean) => {
    setFlag(db, "openingQuestionAsked", true);
    setAsking(false);
    if (yes) onOpen("opening");
  };
  const problems = Object.keys(form.errors).filter((k) => k !== "form").length;
  const lead = PAGE_LEADS[page];
  return (
    <>
      <SubTopBar title={titleOf(page, setUp)} onBack={leave.back} />
      <KeyboardAvoidingView behavior="padding" style={local.root}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={local.main}
        >
          {lead ? <Lead>{lead}</Lead> : null}
          {PAGE_TOPICS[page] ? (
            <HowThisWorks topic={PAGE_TOPICS[page]} />
          ) : null}
          <PageBody page={page} form={form} />
          {fixed ? null : <Button primary label="Save" onPress={save} />}
          <FormError
            text={
              form.errors.form ??
              (problems
                ? "Fix what is marked above, then Save again."
                : undefined)
            }
          />
          <Text
            accessibilityLiveRegion="polite"
            style={[parts.body, { color: c.fg }]}
          >
            {saved ? "✓ Saved" : ""}
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
      <Sheet
        visible={asking}
        title="Does anyone owe you money from before today?"
        onClose={() => answer(false)}
        action={{ label: "Yes, add them", onPress: () => answer(true) }}
      >
        <Button label="No" onPress={() => answer(false)} />
      </Sheet>
      {leave.view}
    </>
  );
}

const local = StyleSheet.create({
  root: { flex: 1 },
  main: { padding: space.s4, gap: space.s4 },
  section: { gap: space.s2 },
  sectionTitle: {
    fontSize: type.s,
    lineHeight: lineHeight(type.s),
    fontWeight: "600",
  },
  list: {
    borderWidth: size.hairline,
    borderRadius: radius.r,
    overflow: "hidden",
  },
  item: {
    minHeight: size.topBar,
    padding: space.s3,
    justifyContent: "center",
    gap: space.s05,
  },
  rowItem: { flexDirection: "row", alignItems: "center", gap: space.s3 },
  rowText: { flex: 1, gap: space.s05 },
  itemTitle: {
    fontSize: type.m,
    lineHeight: lineHeight(type.m),
    fontWeight: "600",
  },
  logo: {
    width: size.touch,
    height: size.touch,
    borderWidth: size.hairline,
    borderRadius: radius.r,
    overflow: "hidden",
  },
  logoImage: { width: size.touch, height: size.touch },
});
