import { useEffect, useReducer, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { HowThisWorks } from "../../help/HowThisWorks";
import { formatUsd } from "../../core";
import { longDate, shortDate, today } from "../../dates";
import {
  DocumentList,
  NewDocumentButtons,
  useDocuments,
} from "../../documents/screens/common";
import { useProblems } from "../../ui/problems";
import { useAskBeforeClosing } from "../../ui/leave";
import { customerOwes } from "../../ledger";
import type { OpeningItem } from "../../opening";
import {
  AddOpeningSheet,
  OpeningItemSheet,
  OpeningList,
  useOpenings,
} from "../../opening/screens/OpeningParts";
import { HeldForCustomer } from "../../payments/screens/CreditParts";
import { useDb } from "../../shell/Records";
import {
  DateField,
  List,
  Row,
  Section,
  SmallButton,
  useFormFocus,
  useToast,
} from "../../ui/forms";
import { TextField } from "../../ui/fields";
import { Button, Sheet, SubTopBar, styles as parts } from "../../ui/parts";
import { useColours } from "../../ui/theme";
import { lineHeight, space, type } from "../../ui/tokens";
import {
  addressLine,
  phoneText,
  type Customer,
  type Note,
  type People,
} from "..";
import { callLink, whatsappFor, whatsappLink } from "../contact";
import { openLink, styles, usePeople, type Nav } from "./common";
import { jobStatusWord } from "./JobScreen";
import { syncRemindersIfChanged } from "../../reminders/expo";
import { useReminderPermission } from "../../reminders/screens/Reminders";

// One Customer: Call and WhatsApp first, the money held for them (Deposits
// and Credit, apart from what they owe), then the follow-up date, Jobs,
// notes, Sites, Documents, Opening balances and the contact details.

export function CustomerScreen({ id, nav }: { id: string; nav: Nav }) {
  const c = useColours();
  const p = usePeople();
  const db = useDb();
  const d = useDocuments();
  const toast = useToast();
  const [changes, refresh] = useReducer((n: number) => n + 1, 0);
  const reminders = useReminderPermission();
  // A follow-up set, done or undone, or the Customer archived: the phone's reminders follow.
  useEffect(() => {
    if (changes > 0) syncRemindersIfChanged(db);
  }, [changes, db]);
  const [showArchivedJobs, setShowArchivedJobs] = useState(false);
  const [noteOpen, setNoteOpen] = useState<Note | "new" | null>(null);
  const [addingOpening, setAddingOpening] = useState(false);
  const [openingOpen, setOpeningOpen] = useState<OpeningItem | null>(null);
  const [removing, setRemoving] = useState(false);
  const openings = useOpenings().items(id);

  const x = p.customer(id);
  const followUp = p.followUp(id);
  const jobs = p.jobs(id, { archived: showArchivedJobs });
  const anyArchivedJobs =
    showArchivedJobs || p.jobs(id, { archived: true }).length > 0;
  const notes = p.notes(id);
  const sites = p.sites(id, { archived: true });
  const phone = x.phones[0]?.number ?? "";
  const whatsapp = whatsappFor(x);
  const failed = (m: string) => toast.show(m);
  const docs = d.list({ customerId: id });
  const owes = customerOwes(db, id);

  const setFollowUp = (date: string) => {
    p.setFollowUp(id, date);
    refresh();
    toast.show(`Follow-up set for ${longDate(date)}.`);
    reminders.remindersChanged();
  };
  const followUpDone = () => markFollowUpDone(p, id, toast, refresh);
  const archive = () => {
    p.archiveCustomer(id);
    refresh();
    toast.show(
      `${x.name} is archived and hidden from lists. Their records are kept.`,
      {
        label: "Undo",
        onPress: () => {
          p.unarchiveCustomer(id);
          refresh();
        },
      },
    );
  };

  const hasPersonalDetails =
    x.phones.length > 0 ||
    x.whatsapp !== "" ||
    x.email !== "" ||
    addressLine(x.address) !== "";
  const removePersonalDetails = () => {
    p.removePersonalDetails(id);
    setRemoving(false);
    refresh();
    toast.show(
      `${x.name}'s personal details are removed. Their Documents are kept.`,
    );
  };

  return (
    <View style={styles.screen}>
      <SubTopBar title={x.name} onBack={nav.back} />
      <ScrollView contentContainerStyle={styles.main}>
        <View style={local.head}>
          <Text style={[parts.small, { color: c.label }]}>
            {[
              x.kind === "person" ? "Person" : "Organisation",
              x.archived ? "Archived" : "",
            ]
              .filter(Boolean)
              .join(" · ")}
          </Text>
          <Text
            accessibilityRole="header"
            style={[local.name, { color: c.fg }]}
          >
            {x.name}
          </Text>
          {owes > 0 ? (
            <Text
              style={[parts.body, local.owes, { color: c.fg }]}
            >{`Owes you ${formatUsd(owes)}`}</Text>
          ) : null}
          {phone || whatsapp ? (
            <View style={styles.buttons}>
              {phone ? (
                <SmallButton
                  icon="phone"
                  label="Call"
                  a11yLabel={`Call ${x.name} on ${phone}`}
                  onPress={() =>
                    void openLink(callLink(phone), failed, "the dialler")
                  }
                />
              ) : null}
              {whatsapp ? (
                <SmallButton
                  icon="chat"
                  label="WhatsApp"
                  a11yLabel={`WhatsApp ${x.name} on ${whatsapp}`}
                  onPress={() =>
                    void openLink(whatsappLink(whatsapp), failed, "WhatsApp")
                  }
                />
              ) : null}
            </View>
          ) : (
            <Text style={[parts.body, { color: c.label }]}>
              No phone number yet. Tap Change details to add one.
            </Text>
          )}
          {x.phones.length > 0 ? (
            <List>
              {x.phones.map((ph, i) => (
                <Row
                  key={i}
                  first={i === 0}
                  title={ph.number}
                  subtitle={ph.tag || undefined}
                  label={`Call ${phoneText(ph)}`}
                  onPress={() =>
                    void openLink(callLink(ph.number), failed, "the dialler")
                  }
                />
              ))}
            </List>
          ) : null}
          {owes > 0 ? (
            <Button
              primary
              label="Record Payment"
              onPress={() => nav.open({ screen: "payment", customerId: id })}
            />
          ) : null}
        </View>

        <HeldForCustomer
          customerId={id}
          customerName={x.name}
          owes={owes}
          nav={nav}
          onChanged={(m) => {
            refresh();
            toast.show(m);
          }}
        />

        <View style={styles.group}>
          <DateField
            label="Follow up on"
            value={followUp?.dueDate ?? ""}
            onChange={setFollowUp}
            min={today()}
            hint={
              followUp
                ? followUp.dueDate <= today()
                  ? "Due now. Mark it done after you call."
                  : "Your phone reminds you at 8 that morning."
                : "Your phone reminds you that morning."
            }
          />
          {followUp ? (
            <View style={styles.buttons}>
              <SmallButton label="Mark follow-up done" onPress={followUpDone} />
            </View>
          ) : null}
        </View>

        <Section
          title="Jobs"
          action={
            x.archived ? null : (
              <SmallButton
                icon="plus"
                label="Add Job"
                onPress={() => nav.open({ screen: "job-form", customerId: id })}
              />
            )
          }
        >
          {jobs.length > 0 ? (
            <List>
              {jobs.map((j, i) => (
                <Row
                  key={j.id}
                  first={i === 0}
                  title={j.title}
                  subtitle={`${j.siteName} · ${jobStatusWord(j)}`}
                  onPress={() => nav.open({ screen: "job", id: j.id })}
                />
              ))}
            </List>
          ) : (
            <Text style={[parts.body, { color: c.label }]}>
              {showArchivedJobs
                ? "No archived Jobs."
                : "No Jobs yet. A Job is the work at one Site."}
            </Text>
          )}
          {anyArchivedJobs ? (
            <View style={styles.buttons}>
              <SmallButton
                label={
                  showArchivedJobs ? "Show current Jobs" : "Show archived Jobs"
                }
                onPress={() => setShowArchivedJobs(!showArchivedJobs)}
              />
            </View>
          ) : null}
        </Section>

        <Section
          title="Notes"
          action={
            <SmallButton
              icon="plus"
              label="Add note"
              onPress={() => setNoteOpen("new")}
            />
          }
        >
          {notes.length > 0 ? (
            <List>
              {notes.map((n, i) => (
                <Row
                  key={n.id}
                  first={i === 0}
                  title={n.text}
                  subtitle={shortDate(n.date)}
                  label={`Note of ${longDate(n.date)}: ${n.text}. Tap to change it.`}
                  onPress={() => setNoteOpen(n)}
                />
              ))}
            </List>
          ) : (
            <Text style={[parts.body, { color: c.label }]}>
              No notes yet. Notes are for you, never printed.
            </Text>
          )}
        </Section>

        <Section
          title="Sites"
          action={
            <SmallButton
              icon="plus"
              label="Add Site"
              onPress={() => nav.open({ screen: "site-form", customerId: id })}
            />
          }
        >
          <List>
            {sites.map((s, i) => (
              <Row
                key={s.id}
                first={i === 0}
                title={s.name}
                subtitle={
                  [
                    s.archived ? "Archived" : "",
                    addressLine(s.address),
                    s.contactName ? `Contact: ${s.contactName}` : "",
                  ]
                    .filter(Boolean)
                    .join(" · ") || undefined
                }
                onPress={() =>
                  nav.open({ screen: "site-form", customerId: id, id: s.id })
                }
              />
            ))}
          </List>
        </Section>

        <Section title="Documents">
          {x.archived ? null : <NewDocumentButtons customerId={id} nav={nav} />}
          {docs.length > 0 ? (
            <DocumentList items={docs} nav={nav} showCustomer={false} />
          ) : (
            <Text style={[parts.body, { color: c.label }]}>
              No Documents yet. Quotations, Invoices and Receipts for this
              Customer show here.
            </Text>
          )}
        </Section>

        {openings.length > 0 ? (
          <Section
            title="Opening balances"
            action={
              x.archived ? null : (
                <SmallButton
                  icon="plus"
                  label="Add"
                  a11yLabel="Add opening balance"
                  onPress={() => setAddingOpening(true)}
                />
              )
            }
          >
            <OpeningList items={openings} onOpen={setOpeningOpen} />
            <HowThisWorks topic="opening-balances" />
          </Section>
        ) : null}

        <Section title="Contact details">
          <List>
            {details(x).map(([k, v], i) => (
              <Row
                key={k}
                first={i === 0}
                title={v}
                subtitle={k}
                label={`${k}: ${v}`}
              />
            ))}
          </List>
        </Section>

        <View style={styles.group}>
          <Button
            label="Change details"
            onPress={() => nav.open({ screen: "customer-form", id })}
          />
          {openings.length === 0 && !x.archived ? (
            <Button
              label="Add opening balance"
              onPress={() => setAddingOpening(true)}
            />
          ) : null}
          {hasPersonalDetails ? (
            <Button
              label="Remove personal details"
              onPress={() => setRemoving(true)}
            />
          ) : null}
          {x.archived ? (
            <Button
              label="Bring back from the archive"
              onPress={() => {
                p.unarchiveCustomer(id);
                refresh();
                toast.show(`${x.name} is back in your Customers.`);
              }}
            />
          ) : (
            <>
              <Button label="Archive Customer" onPress={archive} />
              <Text style={[parts.small, { color: c.label }]}>
                Hidden from lists. Nothing is deleted.
              </Text>
            </>
          )}
        </View>
      </ScrollView>
      <NoteSheet
        customerId={id}
        note={noteOpen}
        onClose={() => setNoteOpen(null)}
        onSaved={(m) => {
          setNoteOpen(null);
          refresh();
          toast.show(m);
        }}
      />
      <AddOpeningSheet
        visible={addingOpening}
        customerId={id}
        onClose={() => setAddingOpening(false)}
        onSaved={(m) => {
          setAddingOpening(false);
          refresh();
          toast.show(m);
        }}
      />
      <OpeningItemSheet
        item={openingOpen}
        onClose={() => setOpeningOpen(null)}
        onChanged={(m) => {
          setOpeningOpen(null);
          refresh();
          toast.show(m);
        }}
        onRecordPayment={() => {
          setOpeningOpen(null);
          nav.open({ screen: "payment", customerId: id });
        }}
      />
      <Sheet
        visible={removing}
        title="Remove personal details?"
        onClose={() => setRemoving(false)}
      >
        <Text style={[parts.body, { color: c.fg }]}>
          Their phone numbers, WhatsApp, email and addresses, Sites included,
          are removed.
        </Text>
        <Text style={[parts.body, { color: c.fg }]}>
          Their name and Issued Documents stay, as records must be kept.
        </Text>
        <Text
          style={[parts.body, parts.strong, { color: c.fg }]}
        >{`This can't be undone.`}</Text>
        <Button
          danger
          label="Remove personal details"
          onPress={removePersonalDetails}
        />
        <Button label="Keep details" onPress={() => setRemoving(false)} />
      </Sheet>
      {reminders.sheet}
      {toast.view}
    </View>
  );
}

/**
 * Marks a Customer's follow-up done and says so, with Undo while its date has
 * not passed. `changed` runs after each change, for the screen and the phone's reminders.
 */
export function markFollowUpDone(
  p: People,
  id: string,
  toast: { show: ReturnType<typeof useToast>["show"] },
  changed: () => void,
) {
  const was = p.followUp(id)!.dueDate;
  p.followUpDone(id);
  changed();
  const undo = {
    label: "Undo",
    onPress: () => {
      p.setFollowUp(id, was);
      changed();
    },
  };
  toast.show("Follow-up marked done.", was >= today() ? undo : undefined);
}

function details(x: Customer): [string, string][] {
  const rows: [string, string][] = [];
  if (x.whatsapp) rows.push(["WhatsApp", x.whatsapp]);
  if (x.email) rows.push(["Email", x.email]);
  const a = addressLine(x.address);
  if (a) rows.push(["Address", a]);
  if (x.taxNumber) rows.push(["Tax number", x.taxNumber]);
  if (rows.length === 0) rows.push(["Contact details", "None yet"]);
  return rows;
}

function NoteSheet({
  customerId,
  note,
  onClose,
  onSaved,
}: {
  customerId: string;
  note: Note | "new" | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const p = usePeople();
  const { problems, attempt, clear } = useProblems();
  const [text, setText] = useState("");
  const [openFor, setOpenFor] = useState<Note | "new" | null>(null);
  if (note !== openFor) {
    setOpenFor(note);
    setText(note && note !== "new" ? note.text : "");
    clear();
  }
  const save = () =>
    attempt(() => {
      if (note === "new") p.addNote(customerId, text);
      else if (note) p.updateNote(note.id, text);
      onSaved(note === "new" ? "Note added." : "Note changed.");
    });
  const form = useFormFocus(["note"], save);
  const leave = useAskBeforeClosing(note !== null, text, onClose);
  return (
    <>
      <Sheet
        visible={note !== null}
        title={note === "new" ? "Add a note" : "Change the note"}
        onClose={leave.close}
      >
        <TextField
          {...form.field("note")}
          label="Note"
          value={text}
          onChange={setText}
          error={problems.note}
          autoFocus
        />
        <Button primary label="Save note" onPress={save} />
      </Sheet>
      {leave.view}
    </>
  );
}

const local = StyleSheet.create({
  head: { gap: space.s2 },
  name: { fontSize: type.l, lineHeight: lineHeight(type.l), fontWeight: "700" },
  owes: { fontWeight: "600", fontVariant: ["tabular-nums"] },
});
