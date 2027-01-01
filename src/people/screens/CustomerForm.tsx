import { useState } from "react";
import { KeyboardAvoidingView, Text } from "react-native";
import {
  FormScroll,
  SmallButton,
  useFormFocus,
  useToast,
} from "../../ui/forms";
import { FieldGroup, TextField, Toggle } from "../../ui/fields";
import {
  MoreDetailsRow,
  MoreDetailsSheet,
  useMoreDetails,
} from "../../ui/MoreDetails";
import { Button, Sheet, SubTopBar, styles as parts } from "../../ui/parts";
import { useColours } from "../../ui/theme";
import {
  customerProblems,
  noAddress,
  untagged,
  type CustomerDetails,
} from "..";
import { InputError } from "../../core";
import { customerMoreDetails } from "../customerMore";
import { pickContact } from "../pickContact";
import { AddressFields } from "./AddressFields";
import { PhoneList, phoneKeys } from "./PhoneList";
import { styles, usePlaces, usePeople, type Nav } from "./common";
import { useProblems } from "../../ui/problems";
import { useAskBeforeLeaving } from "../../ui/leave";

// Adding a Customer (with their first Site and an optional note), or changing
// one. Name and phone are open; the rest sits behind More details. A new
// Customer can be filled in from one contact picked from the phone. A phone is
// optional. A name or phone that matches another Customer gets a warning the
// User can pass with Save anyway.

const blank: CustomerDetails = {
  kind: "person",
  name: "",
  phones: [untagged("")],
  whatsapp: "",
  email: "",
  address: noAddress,
  taxNumber: "",
};

export function CustomerForm({ id, nav }: { id?: string; nav: Nav }) {
  const c = useColours();
  const p = usePeople();
  const toast = useToast();
  const { problems, attempt } = useProblems();
  const [d, setD] = useState<CustomerDetails>(() => {
    if (!id) return blank;
    const x = p.customer(id);
    return { ...x, phones: x.phones.length > 0 ? x.phones : [untagged("")] };
  });
  const [firstSiteName, setFirstSiteName] = useState("");
  const [note, setNote] = useState("");
  const set =
    <K extends keyof CustomerDetails>(k: K) =>
    (v: CustomerDetails[K]) =>
      setD((old) => ({ ...old, [k]: v }));
  const places = usePlaces();
  const leave = useAskBeforeLeaving({ d, firstSiteName, note }, nav.back);

  const fillFromContacts = async () => {
    try {
      const filled = await pickContact();
      if (!filled) return;
      setD((old) => ({ ...old, ...filled }));
      toast.show("Filled in from your contacts. Check the details, then save.");
    } catch {
      toast.show("The contact could not be read. Type the details instead.");
    }
  };

  // Customers these details may repeat, once the User has been warned; null while no warning shows.
  const [same, setSame] = useState<{ id: string; name: string }[] | null>(null);

  const save = (anyway = false) => {
    attempt(
      () => {
        const wrong = customerProblems(d);
        if (Object.keys(wrong).length > 0) throw new InputError(wrong);
        if (!anyway) {
          const found = p.likelySame(d, id);
          if (found.length > 0) {
            setSame(found);
            return;
          }
        }
        setSame(null);
        if (id) {
          p.updateCustomer(id, d);
          nav.back();
        } else {
          const made = p.addCustomer({ ...d, firstSiteName, note });
          nav.replace({ screen: "customer", id: made });
        }
      },
      { refused: (wrong) => form.showFirst(wrong) },
    );
  };
  const saveTapped = () => {
    if (more.ready()) save();
  };
  // The keyboard's Next goes down the open fields, and the last one's Done saves; the same in More details.
  const form = useFormFocus(["name", ...phoneKeys(d.phones)], saveTapped);
  const sheet = useFormFocus(
    [
      "whatsapp",
      "email",
      "address.lines",
      "address.building",
      "address.suburb",
      "address.city",
      "taxNumber",
      ...(id ? [] : ["firstSiteName", "note"]),
    ],
    () => more.done(),
  );

  const more = useMoreDetails({
    groups: customerMoreDetails(d, { firstSiteName, note }, !id),
    check: () => customerProblems(d),
  });
  const sheetError = (k: string) => more.problems[k] ?? problems[k];

  const errorCount = Object.keys(problems).length;
  return (
    <KeyboardAvoidingView behavior="padding" style={styles.screen}>
      <SubTopBar
        title={id ? "Change Customer" : "New Customer"}
        onBack={leave.back}
      />
      <FormScroll form={form} contentContainerStyle={styles.main}>
        {id ? null : (
          <SmallButton
            icon="people"
            label="Fill in from phone contacts"
            onPress={() => void fillFromContacts()}
          />
        )}
        <TextField
          {...form.field("name")}
          label={d.kind === "person" ? "Name" : "Name of the organisation"}
          value={d.name}
          onChange={set("name")}
          error={problems.name}
        />
        <PhoneList
          phones={d.phones}
          onChange={set("phones")}
          errors={problems}
          focus={form.field}
        />
        {errorCount > 0 ? (
          <Text
            accessibilityLiveRegion="polite"
            style={[parts.small, { color: c.bad }]}
          >
            {errorCount === 1
              ? "! Fix the field marked above, then save."
              : "! Fix the fields marked above, then save."}
          </Text>
        ) : null}
        <MoreDetailsRow more={more} />
        <Button
          primary
          label={id ? "Save changes" : "Save Customer"}
          onPress={saveTapped}
        />
      </FormScroll>
      <MoreDetailsSheet more={more}>
        <Toggle
          label="This is a company or organisation"
          value={d.kind === "organisation"}
          onChange={(on) => set("kind")(on ? "organisation" : "person")}
        />
        <TextField
          {...sheet.field("whatsapp")}
          label="WhatsApp number"
          hint="Leave empty to use the first phone"
          keyboardType="phone-pad"
          value={d.whatsapp}
          onChange={set("whatsapp")}
          error={sheetError("whatsapp")}
          autoFocus={more.focus === "whatsapp"}
        />
        <TextField
          {...sheet.field("email")}
          label="Email"
          keyboardType="email-address"
          autoCapitalize="none"
          value={d.email}
          onChange={set("email")}
          error={sheetError("email")}
          autoFocus={more.focus === "email"}
        />
        <FieldGroup title="Address">
          <AddressFields
            value={d.address}
            onChange={set("address")}
            learned={places}
            errors={more.problems}
            focus={more.focus}
            order={sheet.field}
          />
        </FieldGroup>
        <TextField
          {...sheet.field("taxNumber")}
          label="Tax number"
          hint="BP or VAT number, if they have one"
          value={d.taxNumber}
          onChange={set("taxNumber")}
        />
        {id ? null : (
          <>
            <TextField
              {...sheet.field("firstSiteName")}
              label="First Site"
              hint='For example "House". Uses the address above.'
              value={firstSiteName}
              onChange={setFirstSiteName}
            />
            <TextField
              {...sheet.field("note")}
              label="Note"
              hint="For example: prefers WhatsApp"
              value={note}
              onChange={setNote}
            />
          </>
        )}
      </MoreDetailsSheet>
      {leave.view}
      <Sheet
        visible={same !== null}
        title="Already a Customer?"
        onClose={() => setSame(null)}
      >
        <Text style={[parts.body, { color: c.fg }]}>
          {`You already have a Customer with this name or phone number: ${(same ?? []).map((x) => x.name).join(", ")}.`}
        </Text>
        <Button primary label="Save anyway" onPress={() => save(true)} />
      </Sheet>
      {toast.view}
    </KeyboardAvoidingView>
  );
}
