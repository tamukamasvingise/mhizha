import { useEffect, useMemo, useReducer, useState } from "react";
import {
  AccessibilityInfo,
  BackHandler,
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  amountText,
  formatUsd,
  type Cents,
  type PaymentMethod,
} from "../../core";
import { longDate, shortDate } from "../../dates";
import { customerOwes } from "../../ledger";
import { useProblems } from "../../ui/problems";
import type { PaymentStart } from "../../navigation";
import { usePeople, type Nav } from "../../people/screens/common";
import { useSignatureFirst } from "../../setup/screens/SignatureAsk";
import { useDb } from "../../shell/Records";
import { Choice, TextField, Toggle } from "../../ui/fields";
import {
  MoreDetailsRow,
  MoreDetailsSheet,
  useMoreDetails,
} from "../../ui/MoreDetails";
import {
  DateField,
  FormScroll,
  List,
  Row,
  Section,
  SmallButton,
  useFormFocus,
} from "../../ui/forms";
import { useToday } from "../../ui/today";
import {
  Button,
  Sheet,
  SubTopBar,
  Tappable,
  styles as parts,
} from "../../ui/parts";
import { StepFoot } from "../../ui/steps";
import { useColours } from "../../ui/theme";
import { lineHeight, radius, size, space, type } from "../../ui/tokens";
import { reentry as reentryOf } from "../../reentry";
import { FirstNumber } from "../../setup/screens/FirstNumber";
import { payments, type PaymentInput } from "..";
import { paysLine } from "../shortcuts";
import { useAskBeforeClosing, useAskBeforeLeaving } from "../../ui/leave";
import {
  amountToFill,
  creditFrom,
  limitText,
  partAmountFrom,
  paymentFrom,
  type Payable,
} from "../form";

// Recording a Payment (spec section 6): who paid, how much, when and how,
// then what it pays: open Invoices oldest first, then Deposits on accepted
// Quotations; money more than they take is kept as Credit for the Customer.
// "Check Payment" shows what will be saved (the confirmation); "Save and issue
// Receipt" saves it and issues the Receipt in one go.

/** One thing a Payment can pay, as its row shows it. */
type PayableRow = Payable & {
  subtitle: string;
  overdue: boolean;
  jobTitle: string;
};

export function usePayments() {
  const db = useDb();
  return useMemo(() => payments(db, Date.now), [db]);
}

/** New Payment: picks the Customer first when none is given. `startsOn` is all that is ticked; for an Invoice, what is left to pay is filled in too. `reentry` enters again that Receipt number after a Restore. */
export function PaymentScreen({
  customerId,
  startsOn,
  reentry,
  nav,
}: {
  customerId?: string;
  startsOn?: PaymentStart;
  reentry?: number;
  nav: Nav;
}) {
  return customerId ? (
    <PaymentForm
      customerId={customerId}
      startsOn={startsOn}
      reentry={reentry}
      nav={nav}
    />
  ) : (
    <PickCustomer reentry={reentry} nav={nav} />
  );
}

/** The Receipt number being entered again after a Restore, with the days it can be dated. */
export function useReentry(type: "REC" | "REF", n: number | undefined) {
  const db = useDb();
  return useMemo(
    () => (n === undefined ? null : reentryOf(db, Date.now).number(type, n)),
    [db, type, n],
  );
}

function PickCustomer({ reentry, nav }: { reentry?: number; nav: Nav }) {
  const again = useReentry("REC", reentry);
  const c = useColours();
  const db = useDb();
  const p = usePeople();
  const [search, setSearch] = useState("");
  const all = p.customers();
  const shown = p.customers({ search });
  return (
    <View style={styles.screen}>
      <SubTopBar
        title={again ? `Enter again ${again.printed}` : "Payment from"}
        onBack={nav.back}
      />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.main}
      >
        <Text
          accessibilityRole="header"
          style={[styles.question, { color: c.fg }]}
        >
          Who paid you?
        </Text>
        {all.length === 0 ? (
          <>
            <Text style={[parts.body, { color: c.label }]}>
              No Customers yet. Add the Customer and invoice them first.
            </Text>
            <Button
              label="Add a Customer"
              onPress={() => nav.replace({ screen: "customer-form" })}
            />
          </>
        ) : (
          <>
            {all.length > 5 ? (
              <TextField
                label="Find a Customer"
                hint="Part of a name, or a phone number"
                value={search}
                onChange={setSearch}
              />
            ) : null}
            {shown.length > 0 ? (
              <List>
                {shown.map((x, i) => {
                  const owes = customerOwes(db, x.id);
                  return (
                    <Row
                      key={x.id}
                      first={i === 0}
                      title={x.name}
                      subtitle={
                        owes > 0
                          ? `Owes you ${formatUsd(owes)}`
                          : "Owes nothing"
                      }
                      onPress={() =>
                        nav.replace({
                          screen: "payment",
                          customerId: x.id,
                          ...(reentry !== undefined ? { reentry } : {}),
                        })
                      }
                    />
                  );
                })}
              </List>
            ) : (
              <Text style={[parts.body, { color: c.label }]}>
                No Customer matches. Check the spelling, or try a phone number.
              </Text>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

function PaymentForm({
  customerId,
  startsOn,
  reentry,
  nav,
}: {
  customerId: string;
  startsOn?: PaymentStart;
  reentry?: number;
  nav: Nav;
}) {
  const again = useReentry("REC", reentry);
  const [issueDate, setIssueDate] = useState("");
  // Entered again: the number may have been a "Credit applied" Receipt, which received no money.
  const [asCredit, setAsCredit] = useState(false);
  const c = useColours();
  const p = usePeople();
  const pay = usePayments();
  const today = useToday();
  const customer = p.customer(customerId);
  const [payables] = useState<PayableRow[]>(() => [
    ...pay.owing(customerId).map((o): PayableRow => ({
      id: o.id,
      kind: "invoice",
      title: o.number,
      subtitle:
        o.kind === "opening"
          ? [
              o.jobTitle,
              o.oldDate ? shortDate(o.oldDate) : "",
              `${formatUsd(o.owed)} owed`,
            ]
              .filter(Boolean)
              .join(" · ")
          : `${o.jobTitle} · due ${shortDate(o.dueDate)} · ${formatUsd(o.owed)} owed`,
      owed: o.owed,
      suggested: o.owed,
      overdue: o.status === "overdue",
      jobTitle: o.jobTitle,
    })),
    ...pay.deposits(customerId).map((x): PayableRow => ({
      id: x.quotationId,
      kind: "deposit",
      title: `Deposit on ${x.number}`,
      subtitle: [
        x.jobTitle,
        x.asked ? `${formatUsd(x.asked)} asked` : "",
        x.held > 0 ? `${formatUsd(x.held)} held` : "",
        `up to ${formatUsd(x.room)}`,
      ]
        .filter(Boolean)
        .join(" · "),
      owed: x.room,
      suggested: x.suggested,
      overdue: false,
      jobTitle: x.jobTitle,
    })),
  ]);
  const owing = payables.filter((x) => x.kind === "invoice");
  const deposits = payables.filter((x) => x.kind === "deposit");
  const shownMethods = pay.methods().filter((m) => !m.hidden);
  // From an Invoice: only that one, for what is left to pay. The amount follows what is ticked until the User types one.
  const fillsAmount = startsOn?.kind === "invoice";
  const [typedAmount, setTypedAmount] = useState<string | null>(null);
  const [dateReceived, setDateReceived] = useState(today);
  const [method, setMethod] = useState<PaymentMethod>(
    shownMethods[0]?.code ?? "cash",
  );
  const [other, setOther] = useState("");
  // Started on one Invoice or Deposit, only that is ticked. Otherwise open Invoices are; Deposits only when nothing is owed.
  const [ticked, setTicked] = useState<ReadonlySet<string>>(
    () =>
      new Set(
        startsOn
          ? [startsOn.id]
          : (owing.length > 0 ? owing : deposits).map((o) => o.id),
      ),
  );
  const [changed, setChanged] = useState<Readonly<Record<string, Cents>>>({});
  const [separate, setSeparate] = useState(false);
  const [problems, setProblems] = useState<Record<string, string>>({});
  const [checking, setChecking] = useState(false);
  const [changing, setChanging] = useState<PayableRow | null>(null);
  // With one thing owed the form says "Pays INV-0012 · Change" instead of listing it.
  const pays = again ? null : paysLine(payables);
  const [listing, setListing] = useState(false);
  const amountShown =
    typedAmount ?? (fillsAmount ? amountToFill(payables, ticked, changed) : "");
  const leave = useAskBeforeLeaving(
    {
      issueDate,
      asCredit,
      amountShown,
      dateReceived,
      method,
      other,
      ticked,
      changed,
      separate,
    },
    nav.back,
  );
  const more = useMoreDetails({
    groups: [
      {
        name: "separate receipts",
        summary: separate ? "Separate receipts" : "",
        fields: [{ key: "separate", label: "Separate receipts" }],
      },
    ],
    check: () => ({}),
  });

  const paying = paymentFrom(amountShown, payables, ticked, changed);
  const { amount } = paying;
  const input: PaymentInput = {
    customerId,
    amount,
    dateReceived,
    method,
    otherDescription: other,
    parts: paying.parts,
    separate,
    // Shown on the form, and confirmed on Check Payment before it is saved.
    toCredit: paying.toCredit,
    ...(reentry !== undefined
      ? { reentry: { number: reentry, issueDate } }
      : {}),
  };

  // While checking, the phone's Back goes back to the form, not out of the Payment.
  useEffect(() => {
    if (!checking) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      setChecking(false);
      return true;
    });
    return () => sub.remove();
  }, [checking]);

  const toCheck = () => {
    const found = { ...pay.check(input).problems, ...paying.problems };
    setProblems(found);
    if (Object.keys(found).length > 0) {
      AccessibilityInfo.announceForAccessibility(
        `Not ready. ${Object.values(found).join(" ")}`,
      );
      form.showFirst(found);
      return;
    }
    setChecking(true);
  };
  // Next goes from the amount to the description; the last Done checks the Payment.
  const form = useFormFocus(
    ["issueDate", "amount", "dateReceived", "method", "other"],
    toCheck,
    ["issueDate", "dateReceived", "method"],
  );

  if (checking)
    return (
      <CheckPayment
        input={input}
        payables={payables}
        onChange={() => setChecking(false)}
        nav={nav}
        onProblems={(x) => {
          setProblems(x);
          setChecking(false);
        }}
      />
    );

  const toggle = (id: string) => {
    const next = new Set(ticked);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setTicked(next);
    setProblems({});
  };

  return (
    <View style={styles.screen}>
      <SubTopBar
        title={again ? `Enter again ${again.printed}` : "Record Payment"}
        onBack={leave.back}
      />
      <KeyboardAvoidingView behavior="padding" style={styles.screen}>
        <FormScroll form={form} contentContainerStyle={styles.main}>
          <View style={styles.head}>
            <Text style={[parts.small, { color: c.label }]}>From</Text>
            <Text
              accessibilityRole="header"
              style={[styles.question, { color: c.fg }]}
            >
              {customer.name}
            </Text>
          </View>
          {again ? (
            <View
              accessible
              style={[
                styles.notice,
                { backgroundColor: c.surface, borderColor: c.line },
              ]}
            >
              <Text
                style={[parts.body, parts.strong, { color: c.fg }]}
              >{`Entered again as ${again.printed}`}</Text>
              <Text style={[parts.small, { color: c.label }]}>
                {`Type it as on the Customer's copy. It keeps its number.`}
              </Text>
            </View>
          ) : null}
          {again ? (
            <DateField
              boxRef={form.place("issueDate")}
              label={`Date ${again.printed} was issued`}
              hint={`The date on their copy, ${longDate(again.from)} to ${longDate(again.to)}`}
              value={issueDate}
              empty="Pick the date"
              min={again.from}
              max={again.to}
              onChange={(v) => {
                setIssueDate(v);
                if (dateReceived > v) setDateReceived(v);
              }}
              error={problems.issueDate ?? problems.number}
            />
          ) : null}
          {again ? (
            <Choice<"money" | "credit">
              label={`What was ${again.printed}?`}
              options={[
                { value: "money", label: "Money received" },
                { value: "credit", label: "Credit applied" },
              ]}
              value={asCredit ? "credit" : "money"}
              onChange={(v) => {
                setAsCredit(v === "credit");
                setProblems({});
              }}
            />
          ) : null}
          {again && asCredit ? (
            <CreditAppliedAgain
              customerId={customerId}
              printed={again.printed}
              number={reentry!}
              issueDate={issueDate}
              nav={nav}
              onProblems={setProblems}
            />
          ) : null}
          {payables.length === 0 && !asCredit ? (
            <Text style={[parts.body, { color: c.label }]}>
              {`${customer.name} owes nothing now. The whole Payment becomes their Credit.`}
            </Text>
          ) : null}
          {asCredit ? null : (
            <>
              <TextField
                {...form.field("amount")}
                label="Amount received (US$)"
                value={amountShown}
                onChange={(t) => {
                  setTypedAmount(t);
                  setProblems({});
                }}
                error={problems.amount}
                keyboardType="decimal-pad"
              />
              <DateField
                boxRef={form.place("dateReceived")}
                label="Date received"
                hint="Today or an earlier day"
                value={dateReceived}
                max={again && issueDate ? issueDate : today}
                onChange={setDateReceived}
                error={problems.dateReceived}
              />
              <Choice<PaymentMethod>
                boxRef={form.place("method")}
                label="How they paid"
                options={shownMethods.map((m) => ({
                  value: m.code,
                  label: m.name,
                }))}
                value={method}
                onChange={setMethod}
                error={problems.method}
              />
              {method === "other" ? (
                <TextField
                  {...form.field("other")}
                  label="Describe how they paid"
                  hint='For example "Cheque"'
                  value={other}
                  onChange={setOther}
                  error={problems.other}
                />
              ) : null}

              {pays && !listing ? (
                <View style={styles.pays}>
                  <Text
                    style={[
                      parts.body,
                      parts.strong,
                      styles.grow,
                      { color: c.fg },
                    ]}
                  >
                    {pays}
                  </Text>
                  <SmallButton
                    label="Change"
                    a11yLabel="Change what this Payment pays"
                    onPress={() => setListing(true)}
                  />
                </View>
              ) : null}
              {owing.length > 0 && (!pays || listing) ? (
                <Section title="What it pays, oldest first">
                  <List>
                    {owing.map((o, i) => (
                      <TickRow
                        key={o.id}
                        first={i === 0}
                        item={o}
                        ticked={ticked.has(o.id)}
                        amount={paying.on[o.id] ?? 0}
                        onToggle={() => toggle(o.id)}
                        onChange={() => setChanging(o)}
                      />
                    ))}
                  </List>
                </Section>
              ) : null}
              {deposits.length > 0 && (!pays || listing) ? (
                <Section title="Deposits on accepted Quotations">
                  <List>
                    {deposits.map((o, i) => (
                      <TickRow
                        key={o.id}
                        first={i === 0}
                        item={o}
                        ticked={ticked.has(o.id)}
                        amount={paying.on[o.id] ?? 0}
                        onToggle={() => toggle(o.id)}
                        onChange={() => setChanging(o)}
                      />
                    ))}
                  </List>
                  <Text style={[parts.small, { color: c.label }]}>
                    Taken off the Invoice from this Quotation
                  </Text>
                </Section>
              ) : null}
              {problems.parts ? <ProblemText text={problems.parts} /> : null}
              {paying.toCredit > 0 && amount > 0 && payables.length > 0 ? (
                <View
                  accessible
                  accessibilityLiveRegion="polite"
                  style={[
                    styles.notice,
                    { backgroundColor: c.surface, borderColor: c.line },
                  ]}
                >
                  <Text
                    style={[parts.body, parts.strong, { color: c.fg }]}
                  >{`${formatUsd(paying.toCredit)} is more than the ticked items take`}</Text>
                  <Text style={[parts.small, { color: c.label }]}>
                    {`It becomes ${customer.name}'s Credit, unless you change the amounts.`}
                  </Text>
                </View>
              ) : null}
              {problems.clock ? <ProblemText text={problems.clock} /> : null}
              {problems.business ? (
                <ProblemText text={problems.business} />
              ) : null}
              {paying.parts.length > 1 && !again ? (
                <MoreDetailsRow more={more} />
              ) : null}
            </>
          )}
        </FormScroll>
        <MoreDetailsSheet more={more}>
          <Toggle
            label="Separate receipts"
            hint="One Receipt for each Invoice or Deposit"
            value={separate}
            onChange={setSeparate}
          />
        </MoreDetailsSheet>
        {asCredit ? null : (
          <StepFoot next={{ label: "Check Payment", onPress: toCheck }} />
        )}
      </KeyboardAvoidingView>
      {changing ? (
        <ChangeAmount
          item={changing}
          current={paying.on[changing.id] ?? 0}
          onClose={() => setChanging(null)}
          onSave={(cents) => {
            setChanged({ ...changed, [changing.id]: cents });
            setTicked(new Set([...ticked, changing.id]));
            setChanging(null);
          }}
          onReset={() => {
            const { [changing.id]: _, ...rest } = changed;
            setChanged(rest);
            setChanging(null);
          }}
        />
      ) : null}
      {leave.view}
    </View>
  );
}

/** One open Invoice or Deposit: a tick box, what it takes, and what this Payment puts on it. */
function TickRow({
  item: o,
  ticked,
  amount,
  first,
  onToggle,
  onChange,
}: {
  item: PayableRow;
  ticked: boolean;
  amount: Cents;
  first: boolean;
  onToggle: () => void;
  onChange: () => void;
}) {
  const c = useColours();
  const subtitle = o.subtitle;
  return (
    <View
      style={[
        styles.tickRow,
        !first && { borderTopWidth: size.hairline, borderTopColor: c.line },
      ]}
    >
      <Tappable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: ticked }}
        accessibilityLabel={`${o.title}, ${subtitle}, ${formatUsd(amount)} from this Payment`}
        onPress={onToggle}
        style={({ pressed }) => [
          styles.tickMain,
          pressed && { backgroundColor: c.tint },
        ]}
      >
        <View
          style={[
            styles.box,
            ticked
              ? { backgroundColor: c.sel, borderColor: c.brand }
              : { backgroundColor: c.surface, borderColor: c.input },
          ]}
        >
          {ticked ? (
            <Text style={[styles.boxTick, { color: c.selFg }]}>✓</Text>
          ) : null}
        </View>
        <View style={styles.grow}>
          <Text style={[styles.rowTitle, { color: c.fg }]}>{o.title}</Text>
          <Text style={[parts.small, { color: o.overdue ? c.bad : c.label }]}>
            {o.overdue ? `! Overdue · ${subtitle}` : subtitle}
          </Text>
        </View>
        <Text style={[parts.amount, { color: c.fg }]}>{formatUsd(amount)}</Text>
      </Tappable>
      {ticked ? (
        <View style={styles.changeButton}>
          <SmallButton
            label="Change amount"
            a11yLabel={`Change the amount on ${o.title}`}
            onPress={onChange}
          />
        </View>
      ) : null}
    </View>
  );
}

function ChangeAmount({
  item,
  current,
  onClose,
  onSave,
  onReset,
}: {
  item: PayableRow;
  current: Cents;
  onClose: () => void;
  onSave: (cents: Cents) => void;
  onReset: () => void;
}) {
  const [text, setText] = useState(current > 0 ? amountText(current) : "");
  const [error, setError] = useState<string | undefined>();
  const save = () => {
    const read = partAmountFrom(text, item);
    if (!read.ok) return setError(read.problems.amount);
    onSave(read.value);
  };
  const form = useFormFocus(["amount"], save);
  const leave = useAskBeforeClosing(true, text, onClose);
  return (
    <>
      <Sheet visible title={`Amount on ${item.title}`} onClose={leave.close}>
        <TextField
          {...form.field("amount")}
          label="Amount from this Payment (US$)"
          hint={limitText(item)}
          value={text}
          onChange={(t) => {
            setText(t);
            setError(undefined);
          }}
          error={error}
          keyboardType="decimal-pad"
        />
        <Button primary label="Use this amount" onPress={save} />
        <Button label="Fill oldest first again" onPress={onReset} />
      </Sheet>
      {leave.view}
    </>
  );
}

/** What will be saved, before it is: the amount, how and when, what it pays, and the Receipts it issues. */
function CheckPayment({
  input,
  payables,
  onChange,
  onProblems,
  nav,
}: {
  input: PaymentInput;
  payables: readonly PayableRow[];
  onChange: () => void;
  onProblems: (problems: Record<string, string>) => void;
  nav: Nav;
}) {
  const c = useColours();
  const p = usePeople();
  const pay = usePayments();
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  const checked = pay.check(input);
  const name = p.customer(input.customerId).name;
  const method = pay.methods().find((m) => m.code === input.method)!.name;
  const how =
    input.method === "other"
      ? `${method}: ${input.otherDescription.trim()}`
      : method;
  const many = checked.receipts.length > 1;
  // The first Receipt with no signature drawn asks for it, then saves.
  const sign = useSignatureFirst();
  const { attempt } = useProblems();
  const save = () => {
    let ids: string[] = [];
    if (attempt(() => (ids = pay.record(input)), { refused: onProblems }))
      nav.replace({ screen: "document", id: ids.at(-1)! });
  };
  return (
    <View style={styles.screen}>
      <SubTopBar title="Check Payment" onBack={onChange} />
      <ScrollView contentContainerStyle={styles.main}>
        <View
          style={styles.head}
          accessible
          accessibilityLabel={`${name} paid ${formatUsd(input.amount)}, ${how}, received ${longDate(input.dateReceived)}`}
        >
          <Text style={[parts.body, { color: c.label }]}>{`${name} paid`}</Text>
          <Text style={[styles.big, { color: c.fg }]}>
            {formatUsd(input.amount)}
          </Text>
          <Text
            style={[parts.body, { color: c.label }]}
          >{`${how} · received ${longDate(input.dateReceived)}`}</Text>
          {input.reentry ? (
            <Text
              style={[parts.body, { color: c.label }]}
            >{`Entered again, dated ${longDate(input.reentry.issueDate)}`}</Text>
          ) : null}
        </View>
        <List>
          {input.parts.map((x, i) => {
            const id = "quotationId" in x ? x.quotationId : x.invoiceId;
            const o = payables.find((y) => y.id === id)!;
            return (
              <Row
                key={id}
                first={i === 0}
                title={o.jobTitle ? `${o.title} · ${o.jobTitle}` : o.title}
                subtitle={
                  o.kind === "deposit"
                    ? "Held as a Deposit until the Invoice"
                    : o.owed - x.amount > 0
                      ? `Left to pay: ${formatUsd(o.owed - x.amount)}`
                      : "✓ Paid in full"
                }
                right={
                  <Text style={[parts.amount, { color: c.fg }]}>
                    {formatUsd(x.amount)}
                  </Text>
                }
              />
            );
          })}
          {input.toCredit ? (
            <Row
              first={input.parts.length === 0}
              title="Kept as Credit"
              subtitle={`${name}'s money, held for their next Invoice`}
              right={
                <Text style={[parts.amount, { color: c.fg }]}>
                  {formatUsd(input.toCredit)}
                </Text>
              }
            />
          ) : null}
        </List>
        {checked.warnings.map((w) => (
          <View
            key={w}
            accessible
            style={[
              styles.notice,
              { backgroundColor: c.surface, borderColor: c.line },
            ]}
          >
            <Text style={[parts.body, parts.strong, { color: c.fg }]}>
              An earlier year
            </Text>
            <Text style={[parts.small, { color: c.label }]}>{w}</Text>
          </View>
        ))}
        <Text style={[parts.body, { color: c.label }]}>
          {`Saving issues ${many ? `${checked.receipts.length} Receipts, ${checked.receipts.join(", ")}, one for each part` : `Receipt ${checked.receipts[0]}`}. To correct one later, cancel it.`}
        </Text>
        {input.reentry ? null : <FirstNumber type="REC" onChanged={refresh} />}
      </ScrollView>
      <StepFoot
        onBack={onChange}
        next={{
          label: many ? "Save and issue Receipts" : "Save and issue Receipt",
          onPress: () => sign.issue(save),
        }}
      />
      {sign.sheet}
    </View>
  );
}

function ProblemText({ text }: { text: string }) {
  const c = useColours();
  return (
    <Text
      accessibilityLiveRegion="polite"
      style={[parts.small, parts.problem, { color: c.bad }]}
    >
      {`! ${text}`}
    </Text>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  main: { padding: space.s4, paddingBottom: space.s8, gap: space.s4 },
  head: { gap: space.s1 },
  group: { gap: space.s4 },
  question: {
    fontSize: type.l,
    lineHeight: lineHeight(type.l),
    fontWeight: "700",
  },
  big: {
    fontSize: type.xl,
    lineHeight: lineHeight(type.xl),
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  grow: { flex: 1, gap: space.s05 },
  rowTitle: {
    fontSize: type.m,
    lineHeight: lineHeight(type.m),
    fontWeight: "600",
  },
  tickRow: { paddingBottom: space.s1 },
  tickMain: {
    minHeight: size.topBar,
    padding: space.s3,
    flexDirection: "row",
    alignItems: "center",
    gap: space.s3,
  },
  box: {
    width: size.icon + space.s1,
    height: size.icon + space.s1,
    borderRadius: radius.r,
    borderWidth: size.hairline,
    alignItems: "center",
    justifyContent: "center",
  },
  boxTick: {
    fontSize: type.s,
    lineHeight: lineHeight(type.s),
    fontWeight: "700",
  },
  changeButton: {
    flexDirection: "row",
    justifyContent: "flex-end",
    paddingHorizontal: space.s3,
    paddingBottom: space.s2,
  },
  notice: {
    borderWidth: size.hairline,
    borderRadius: radius.r,
    padding: space.s3,
    gap: space.s05,
  },
  pays: { flexDirection: "row", alignItems: "center", gap: space.s3 },
});

/**
 * Entering again a "Credit applied" Receipt issued on its own: the Invoice it
 * applied Credit to and how much, as on the Customer's copy. It keeps its
 * number and is dated the day it was first issued.
 */
function CreditAppliedAgain({
  customerId,
  printed,
  number,
  issueDate,
  nav,
  onProblems,
}: {
  customerId: string;
  printed: string;
  number: number;
  issueDate: string;
  nav: Nav;
  onProblems: (problems: Record<string, string>) => void;
}) {
  const c = useColours();
  const pay = usePayments();
  const held = pay.creditHeld(customerId);
  const invoices = pay.owing(customerId).filter((o) => o.kind === "invoice");
  const [invoiceId, setInvoiceId] = useState(invoices[0]?.id ?? "");
  const [text, setText] = useState("");
  const { problems, attempt, show, clear } = useProblems("Not entered");
  const sign = useSignatureFirst();
  if (held <= 0 || invoices.length === 0)
    return (
      <Text style={[parts.body, { color: c.label }]}>
        {held <= 0
          ? "No Credit is held. First enter the Receipt it came in on."
          : "No Invoice is owed. First enter the Invoice the Credit went on."}
      </Text>
    );
  const enter = () => {
    const read = creditFrom(text);
    if (!read.ok) return show(read.problems);
    sign.issue(() => applyAgain(read.value));
  };
  const applyAgain = (cents: number) => {
    let id = "";
    const saved = attempt(
      () =>
        (id = pay.applyCredit(invoiceId, cents, {
          reentry: { number, issueDate },
        })),
      {
        // The amount's problem shows here; the others on the form.
        refused: ({ amount: _amount, ...rest }) => onProblems(rest),
      },
    );
    if (!saved) return;
    AccessibilityInfo.announceForAccessibility(
      `${printed} entered again. Used ${formatUsd(cents)} of their Credit.`,
    );
    nav.replace({ screen: "document", id });
  };
  return (
    <View style={styles.group}>
      <Text style={[parts.body, { color: c.label }]}>
        {`No new money: it used some of their ${formatUsd(held)} Credit.`}
      </Text>
      <Choice<string>
        label="Applied to"
        options={invoices.map((o) => ({ value: o.id, label: o.number }))}
        value={invoiceId}
        onChange={setInvoiceId}
      />
      <TextField
        label="Credit applied (US$)"
        hint="The amount on the Customer's copy"
        value={text}
        onChange={(t) => {
          setText(t);
          clear();
        }}
        error={problems.amount}
        keyboardType="decimal-pad"
      />
      <Button primary label={`Enter again ${printed}`} onPress={enter} />
      {sign.sheet}
    </View>
  );
}
