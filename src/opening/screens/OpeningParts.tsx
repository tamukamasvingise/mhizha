import { useMemo, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { HowThisWorks } from "../../help/HowThisWorks";
import { formatUsd, InputError, refusal } from "../../core";
import { longDate, shortDate } from "../../dates";
import { useCorrections } from "../../corrections/screens/CorrectionParts";
import { noAddress, untagged, type CustomerDetails } from "../../people";
import { usePeople } from "../../people/screens/common";
import { useDb } from "../../shell/Records";
import { startDate } from "../../setup/store";
import { Choice, TextField } from "../../ui/fields";
import {
  DateField,
  List,
  Row,
  SmallButton,
  useFormFocus,
  type FieldFocus,
} from "../../ui/forms";
import {
  MoreDetailsRow,
  moreDetailsPage,
  useMoreDetails,
} from "../../ui/MoreDetails";
import { Button, Sheet, styles as parts } from "../../ui/parts";
import { useColours } from "../../ui/theme";
import { useProblems } from "../../ui/problems";
import { useAskBeforeClosing } from "../../ui/leave";
import { lineHeight, space, type } from "../../ui/tokens";
import {
  monthName,
  openingBalances,
  openingLine,
  type OpeningItem,
  type OpeningKind,
  type Openings,
} from "..";
import { openingMoreDetails } from "../openingMore";
import { openingFrom } from "../openingForm";

// The Opening balance parts the Customer screen, the setup step and Settings
// share: the list of items, the sheet that adds one, the sheet that shows one
// (Record Payment, make its Credit a Deposit, Cancel), and the months of sales
// before the Start date.

export function useOpenings(): Openings {
  const db = useDb();
  return useMemo(() => openingBalances(db, Date.now), [db]);
}

/** The item's title in a list: "Opening balance · invoice 1234", with the Customer's name where asked. */
function itemTitle(x: OpeningItem, withCustomer: boolean): string {
  const title = x.oldNumber
    ? `Opening balance · invoice ${x.oldNumber}`
    : "Opening balance";
  return withCustomer ? `${x.customerName} · ${title}` : title;
}

function itemSubtitle(x: OpeningItem): string {
  const amount =
    x.kind === "owed"
      ? `${formatUsd(x.left)} owed`
      : `${formatUsd(x.amount)} held for them`;
  const state =
    x.status === "cancelled"
      ? "Cancelled"
      : x.status === "paid"
        ? "✓ Paid"
        : x.status === "closed"
          ? "Closed: written off"
          : x.status === "used"
            ? x.depositOn
              ? `Deposit on ${x.depositOn}`
              : "Used"
            : x.kind === "owed" && x.left < x.amount
              ? `${formatUsd(x.amount - x.left)} paid`
              : x.kind === "credit" && x.left < x.amount
                ? `${formatUsd(x.left)} left`
                : "";
  return [
    x.oldDate ? shortDate(x.oldDate) : "",
    x.status === "cancelled" ? formatUsd(x.amount) : amount,
    x.jobTitle,
    state,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** Items as list rows; tapping one opens its sheet. */
export function OpeningList({
  items,
  withCustomer = false,
  onOpen,
}: {
  items: readonly OpeningItem[];
  withCustomer?: boolean;
  onOpen?: (x: OpeningItem) => void;
}) {
  return (
    <List>
      {items.map((x, i) => (
        <Row
          key={x.id}
          first={i === 0}
          title={itemTitle(x, withCustomer)}
          subtitle={itemSubtitle(x)}
          label={`${withCustomer ? `${x.customerName}, ` : ""}${openingLine(x)}${x.status === "cancelled" ? ", Cancelled" : ""}`}
          onPress={onOpen ? () => onOpen(x) : undefined}
        />
      ))}
    </List>
  );
}

const NEW_CUSTOMER = "__new";

/**
 * Adds an Opening balance item. Given a Customer, it is for them; otherwise
 * (in setup) the User picks a Customer or types a new one's name.
 */
export function AddOpeningSheet({
  visible,
  customerId,
  onClose,
  onSaved,
}: {
  visible: boolean;
  customerId?: string;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const c = useColours();
  const db = useDb();
  const p = usePeople();
  const ob = useOpenings();
  const start = startDate(db);
  const customers = customerId ? [] : p.customers();
  const [who, setWho] = useState<string>(
    customerId ?? customers[0]?.id ?? NEW_CUSTOMER,
  );
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [kind, setKind] = useState<OpeningKind>("owed");
  const [oldNumber, setOldNumber] = useState("");
  const [oldDate, setOldDate] = useState("");
  const [amountText, setAmountText] = useState("");
  const [note, setNote] = useState("");
  const [jobId, setJobId] = useState("");
  const { problems, show: setProblems, attempt } = useProblems();
  const [wasVisible, setWasVisible] = useState(false);
  if (visible !== wasVisible) {
    // Each time it opens, it starts empty.
    setWasVisible(visible);
    if (visible) {
      setWho(customerId ?? customers[0]?.id ?? NEW_CUSTOMER);
      setNewName("");
      setNewPhone("");
      setKind("owed");
      setOldNumber("");
      setOldDate("");
      setAmountText("");
      setNote("");
      setJobId("");
      setProblems({});
    }
  }
  const jobs = who === NEW_CUSTOMER ? [] : p.jobs(who);
  // The earlier invoice's number and date, a Note and the Job sit behind More details, a second page of this sheet.
  const latest = useRef(problems);
  latest.current = problems;
  const more = useMoreDetails({
    groups: openingMoreDetails({
      kind,
      oldNumber,
      oldDate,
      note,
      jobTitle: jobs.find((j) => j.id === jobId)?.title ?? "",
    }),
    check: () => latest.current,
  });

  // A new Customer needs a name and a phone, as on the Customer form.
  const newCustomer: CustomerDetails = {
    kind: "person",
    name: newName,
    phones: [untagged(newPhone)],
    whatsapp: "",
    email: "",
    address: noAddress,
    taxNumber: "",
  };

  const save = () => {
    const read = openingFrom(
      { kind, amount: amountText, oldNumber, oldDate, note, jobId },
      who === NEW_CUSTOMER ? newCustomer : null,
    );
    if (!read.ok) {
      setProblems(read.problems);
      return form.showFirst(read.problems);
    }
    const item = read.value;
    const saved = attempt(
      () =>
        db.transaction(() => {
          const id =
            who === NEW_CUSTOMER
              ? p.addCustomer({ ...newCustomer, firstSiteName: "", note: "" })
              : who;
          ob.add({ ...item, customerId: id });
        }),
      {
        quiet: true,
        refused: (found) => {
          // A problem with a field behind More details opens it at that field.
          latest.current = found;
          more.ready();
        },
      },
    );
    if (!saved) return;
    onSaved(`Opening balance of ${formatUsd(item.amount)} added.`);
  };
  const saveTapped = () => {
    if (more.ready()) save();
  };
  // Next goes down the open fields and the last one's Done saves; on the More details page, Done closes it.
  const form = useFormFocus(
    ["name", "phones.0", "amount", ...(kind === "credit" ? ["note"] : [])],
    saveTapped,
  );
  const page = useFormFocus(
    ["oldNumber", ...(kind === "owed" ? ["note"] : [])],
    () => more.done(),
  );
  const leave = useAskBeforeClosing(
    visible,
    {
      who,
      newName,
      newPhone,
      kind,
      oldNumber,
      oldDate,
      amountText,
      note,
      jobId,
    },
    onClose,
  );

  if (more.open)
    return (
      <>
        <Sheet visible={visible} {...moreDetailsPage(more)}>
          <TextField
            {...page.field("oldNumber")}
            label="Invoice number"
            value={oldNumber}
            onChange={setOldNumber}
            autoFocus={more.focus === null}
          />
          <DateField
            label="Invoice date"
            value={oldDate}
            max={start}
            onChange={setOldDate}
            error={problems.oldDate}
            empty="No date"
          />
          {oldDate ? (
            <View style={local.buttons}>
              <SmallButton
                label="No date"
                a11yLabel="Leave the invoice date empty"
                onPress={() => setOldDate("")}
              />
            </View>
          ) : null}
          {kind === "owed" ? (
            <TextField
              {...page.field("note")}
              label="Note"
              value={note}
              onChange={setNote}
              error={problems.note}
              autoFocus={more.focus === "note"}
            />
          ) : null}
          {jobs.length > 0 ? (
            <Choice<string>
              label="Job"
              options={[
                { value: "", label: "None" },
                ...jobs.map((j) => ({ value: j.id, label: j.title })),
              ]}
              value={jobId}
              onChange={setJobId}
              error={problems.jobId}
            />
          ) : null}
        </Sheet>
        {leave.view}
      </>
    );

  return (
    <>
      <Sheet
        visible={visible}
        title="Add opening balance"
        onClose={leave.close}
      >
        <Text style={[parts.body, { color: c.label }]}>
          {`Money customers owed you, or you held for them, on ${longDate(start)}.`}
        </Text>
        {customerId ? null : (
          <>
            {customers.length > 0 ? (
              <Choice<string>
                label="Customer"
                options={[
                  ...customers.map((x) => ({ value: x.id, label: x.name })),
                  { value: NEW_CUSTOMER, label: "A new Customer" },
                ]}
                value={who}
                onChange={(v) => {
                  setWho(v);
                  setJobId("");
                }}
              />
            ) : null}
            {who === NEW_CUSTOMER ? (
              <>
                <TextField
                  {...form.field("name")}
                  label="Customer's name"
                  value={newName}
                  onChange={setNewName}
                  error={problems.name}
                  autoCapitalize="words"
                />
                <TextField
                  {...form.field("phones.0")}
                  label="Customer's phone"
                  hint="For example 077 123 4567"
                  keyboardType="phone-pad"
                  value={newPhone}
                  onChange={setNewPhone}
                  error={problems["phones.0"]}
                />
              </>
            ) : null}
          </>
        )}
        <Choice<OpeningKind>
          label="What was it?"
          options={[
            { value: "owed", label: "They owed me" },
            { value: "credit", label: "I held their money" },
          ]}
          value={kind}
          onChange={setKind}
        />
        <TextField
          {...form.field("amount")}
          label={
            kind === "owed"
              ? "Amount still owed (US$)"
              : "Amount you held (US$)"
          }
          value={amountText}
          onChange={setAmountText}
          error={problems.amount}
          keyboardType="decimal-pad"
        />
        {kind === "credit" ? (
          <TextField
            {...form.field("note")}
            label="What the money was for"
            hint='For example "Deposit for the roof"'
            value={note}
            onChange={setNote}
            error={problems.note}
          />
        ) : null}
        {problems.clock ? <ProblemLine text={problems.clock} /> : null}
        <MoreDetailsRow more={more} />
        <Button primary label="Save" onPress={saveTapped} />
      </Sheet>
      {leave.view}
    </>
  );
}

/**
 * One item: what it is, then what can be done with it. An item owed can be
 * paid (Record Payment); Credit held can become an Accepted Quotation's
 * Deposit; a wrong item is Cancelled with a reason and entered again. A
 * debt that will never be paid is written off with a reason, and can be undone.
 */
export function OpeningItemSheet({
  item,
  onClose,
  onChanged,
  onRecordPayment,
}: {
  item: OpeningItem | null;
  onClose: () => void;
  onChanged: (message: string) => void;
  onRecordPayment?: () => void;
}) {
  const c = useColours();
  const ob = useOpenings();
  const fix = useCorrections();
  const [reason, setReason] = useState("");
  const [why, setWhy] = useState("");
  const { problems, show: setProblems, attempt: save } = useProblems();
  // Write off and Cancel are rare: each shows its reason field only once tapped.
  const [asking, setAsking] = useState<"write-off" | "cancel" | null>(null);
  const [openFor, setOpenFor] = useState<string | null>(null);
  if ((item?.id ?? null) !== openFor) {
    setOpenFor(item?.id ?? null);
    setReason("");
    setWhy("");
    setProblems({});
    setAsking(null);
  }
  if (!item) return null;
  const x = ob.item(item.id);
  const quotations = ob.depositQuotations(x.id);
  const attempt = (fn: () => void, message: string) => {
    if (save(fn, { quiet: true })) onChanged(message);
  };
  const title = x.oldNumber
    ? `Opening balance · invoice ${x.oldNumber}`
    : "Opening balance";
  return (
    <Sheet visible title={title} onClose={onClose}>
      <Text style={[parts.body, parts.strong, { color: c.fg }]}>
        {sheetLine(x)}
      </Text>
      <Text style={[parts.small, { color: c.label }]}>
        {[
          `Dated ${longDate(x.date)}, your Start date`,
          x.jobTitle ? `Job: ${x.jobTitle}` : "",
          x.kind === "owed" && x.note ? x.note : "",
        ]
          .filter(Boolean)
          .join(" · ")}
      </Text>
      {x.status === "cancelled" ? (
        <Text
          style={[parts.body, { color: c.fg }]}
        >{`Cancelled on ${longDate(x.cancelledOn!)}: ${x.cancelReason}`}</Text>
      ) : (
        <>
          {x.status === "paid" ? (
            <Text style={[parts.body, { color: c.fg }]}>✓ Paid</Text>
          ) : null}
          {x.status === "used" ? (
            <Text style={[parts.body, { color: c.fg }]}>
              {x.depositOn
                ? `This Credit is the Deposit on ${x.depositOn}.`
                : "This Credit has been applied to Invoices or refunded."}
            </Text>
          ) : null}
          {x.kind === "owed" && x.status === "open" && onRecordPayment ? (
            <Button primary label="Record Payment" onPress={onRecordPayment} />
          ) : null}
          {x.kind === "credit" && x.status === "open" ? (
            <View style={local.group}>
              <Text
                accessibilityRole="header"
                style={[local.heading, { color: c.label }]}
              >
                Use it as a Deposit
              </Text>
              {quotations.length > 0 ? (
                <List>
                  {quotations.map((q, i) => (
                    <Row
                      key={q.id}
                      first={i === 0}
                      title={`Make it the Deposit on ${q.number}`}
                      subtitle={[q.jobTitle, `Total ${formatUsd(q.total)}`]
                        .filter(Boolean)
                        .join(" · ")}
                      onPress={() =>
                        attempt(
                          () => ob.makeDeposit(x.id, q.id),
                          `${formatUsd(x.left)} is now the Deposit on ${q.number}.`,
                        )
                      }
                    />
                  ))}
                </List>
              ) : (
                <Text style={[parts.small, { color: c.label }]}>
                  An accepted Quotation for this work can take it as its
                  Deposit.
                </Text>
              )}
              {problems.quotation ? (
                <ProblemLine text={problems.quotation} />
              ) : null}
            </View>
          ) : null}
          {x.kind === "owed" &&
          x.status === "open" &&
          asking !== "write-off" ? (
            <Button label="Write off" onPress={() => setAsking("write-off")} />
          ) : null}
          {x.kind === "owed" &&
          x.status === "open" &&
          asking === "write-off" ? (
            <View style={local.group}>
              <TextField
                label="Never going to be paid? Say why"
                hint='For example "Business closed down"'
                value={why}
                onChange={setWhy}
                error={problems.writeOff}
              />
              <Button
                label={`Write off ${formatUsd(x.left)}`}
                onPress={() =>
                  attempt(
                    () => {
                      // Whatever is wrong shows under the reason typed for it.
                      const refused = refusal(() => fix.writeOff(x.id, why));
                      if (refused)
                        throw new InputError({ writeOff: refused.message });
                    },
                    `${formatUsd(x.left)} written off.`,
                  )
                }
              />
            </View>
          ) : null}
          {x.status === "closed" ? (
            <View style={local.group}>
              {fix
                .writeOffs(x.id)
                .filter((w) => w.undoneOn === null)
                .map((w) => (
                  <Text
                    key={w.id}
                    style={[parts.body, { color: c.fg }]}
                  >{`${formatUsd(w.amount)} written off on ${longDate(w.date)}: ${w.reason}`}</Text>
                ))}
              <Button
                label="Undo Write-off"
                onPress={() =>
                  attempt(() => {
                    for (const w of fix.writeOffs(x.id))
                      if (w.undoneOn === null) fix.undoWriteOff(w.id);
                  }, "Write-off undone. It is owed again.")
                }
              />
            </View>
          ) : null}
          {(x.status === "open" || x.status === "closed") &&
          asking !== "cancel" ? (
            <Button danger label="Cancel" onPress={() => setAsking("cancel")} />
          ) : null}
          {(x.status === "open" || x.status === "closed") &&
          asking === "cancel" ? (
            <View style={local.group}>
              <TextField
                label="Reason to cancel"
                value={reason}
                onChange={setReason}
                error={problems.reason}
              />
              <Button
                danger
                label="Cancel this opening balance"
                onPress={() =>
                  attempt(
                    () => ob.cancel(x.id, reason),
                    "Opening balance cancelled.",
                  )
                }
              />
              <Text style={[parts.small, { color: c.label }]}>
                If it was wrong, cancel it and add it again.
              </Text>
              <HowThisWorks topic="opening-balances" />
            </View>
          ) : null}
          {problems.clock ? <ProblemLine text={problems.clock} /> : null}
        </>
      )}
    </Sheet>
  );
}

/** The sheet's first line: what the title does not already say (the old date, the amount, a Credit's note). */
function sheetLine(x: OpeningItem): string {
  return openingLine(x)
    .split(" · ")
    .filter(
      (part) =>
        part !== "Opening balance" &&
        part !== (x.oldNumber ? `invoice ${x.oldNumber}` : ""),
    )
    .join(" · ");
}

/** The 12 months before the Start date, a sales total for each; empty months stay blank. */
export function SalesBeforeStartForm({
  texts,
  onChange,
  problems,
  focus,
}: {
  texts: Readonly<Record<string, string>>;
  onChange: (month: string, text: string) => void;
  problems: Readonly<Record<string, string>>;
  /** Each month's place in the page's keyboard order (`useFormFocus`), keyed by month. */
  focus?: (month: string) => FieldFocus;
}) {
  return (
    <View style={local.group}>
      {Object.keys(texts).map((month) => (
        <TextField
          {...focus?.(month)}
          key={month}
          label={`${monthName(month)} (US$)`}
          value={texts[month]!}
          onChange={(t) => onChange(month, t)}
          error={problems[month]}
          keyboardType="decimal-pad"
        />
      ))}
    </View>
  );
}

function ProblemLine({ text }: { text: string }) {
  const c = useColours();
  return (
    <Text
      accessibilityLiveRegion="polite"
      style={[parts.small, parts.strong, { color: c.bad }]}
    >{`! ${text}`}</Text>
  );
}

const local = StyleSheet.create({
  group: { gap: space.s3 },
  buttons: { flexDirection: "row", flexWrap: "wrap", gap: space.s2 },
  heading: {
    fontSize: type.s,
    lineHeight: lineHeight(type.s),
    fontWeight: "600",
  },
});

/**
 * Every Opening balance item not Cancelled, by Customer, with Add opening
 * balance: the setup step and the Settings page.
 */
export function OpeningBalancesForm() {
  const c = useColours();
  const ob = useOpenings();
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<OpeningItem | null>(null);
  const [note, setNote] = useState("");
  const items = ob.all();
  return (
    <View style={local.group}>
      {items.length > 0 ? (
        <OpeningList items={items} withCustomer onOpen={setOpen} />
      ) : (
        <Text style={[parts.body, { color: c.label }]}>None added.</Text>
      )}
      <Button label="Add opening balance" onPress={() => setAdding(true)} />
      <Text
        accessibilityLiveRegion="polite"
        style={[parts.body, { color: c.fg }]}
      >
        {note}
      </Text>
      <AddOpeningSheet
        visible={adding}
        onClose={() => setAdding(false)}
        onSaved={(m) => {
          setAdding(false);
          setNote(`✓ ${m}`);
        }}
      />
      <OpeningItemSheet
        item={open}
        onClose={() => setOpen(null)}
        onChanged={(m) => {
          setOpen(null);
          setNote(`✓ ${m}`);
        }}
      />
    </View>
  );
}
