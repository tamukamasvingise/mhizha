import { useState } from "react";
import { KeyboardAvoidingView, Text } from "react-native";
import { FormScroll, useFormFocus, useToast } from "../../ui/forms";
import { TextField } from "../../ui/fields";
import { AddressFields } from "./AddressFields";
import {
  MoreDetailsRow,
  MoreDetailsSheet,
  useMoreDetails,
} from "../../ui/MoreDetails";
import { Button, SubTopBar, styles as parts } from "../../ui/parts";
import { useColours } from "../../ui/theme";
import { phoneProblem, type SiteDetails } from "..";
import { refusal } from "../../core";
import { siteMoreDetails } from "../siteMore";
import { styles, usePlaces, usePeople, type Nav } from "./common";
import { useProblems } from "../../ui/problems";
import { useAskBeforeLeaving } from "../../ui/leave";

// Adding or changing a Site: its name, Suburb and Town or city; the street,
// building and a contact person behind More details. A new Site starts with
// its Customer's address.

export function SiteForm({
  customerId,
  id,
  nav,
}: {
  customerId: string;
  id?: string;
  nav: Nav;
}) {
  const c = useColours();
  const p = usePeople();
  const places = usePlaces();
  const toast = useToast();
  const { problems, attempt } = useProblems();
  const existing = id ? p.site(id) : null;
  const [d, setD] = useState<SiteDetails>(() =>
    existing
      ? {
          name: existing.name,
          address: existing.address,
          contactName: existing.contactName,
          contactPhone: existing.contactPhone,
        }
      : {
          name: "",
          address: p.customer(customerId).address,
          contactName: "",
          contactPhone: "",
        },
  );
  const [archived, setArchived] = useState(existing?.archived ?? false);
  const leave = useAskBeforeLeaving(d, nav.back);
  const set =
    <K extends keyof SiteDetails>(k: K) =>
    (v: SiteDetails[K]) =>
      setD((old) => ({ ...old, [k]: v }));

  const more = useMoreDetails({
    groups: siteMoreDetails(d),
    check: (): Record<string, string> => {
      const problem = phoneProblem(d.contactPhone, d.address.country);
      return problem ? { contactPhone: problem } : {};
    },
  });
  const sheetError = (k: string) => more.problems[k] ?? problems[k];

  const save = () =>
    attempt(
      () => {
        if (id) p.updateSite(id, d);
        else p.addSite(customerId, d);
        nav.back();
      },
      { refused: (wrong) => form.showFirst(wrong) },
    );
  const saveTapped = () => {
    if (more.ready()) save();
  };
  const form = useFormFocus(
    ["name", "address.suburb", "address.city"],
    saveTapped,
  );
  const sheet = useFormFocus(
    ["address.lines", "address.building", "contactName", "contactPhone"],
    () => more.done(),
  );

  const archive = () => {
    const refused = refusal(() => p.archiveSite(id!));
    if (refused) return toast.show(refused.message);
    setArchived(true);
    toast.show(
      "Site archived. New Jobs cannot be put here. Its Jobs are kept.",
      {
        label: "Undo",
        onPress: () => {
          p.unarchiveSite(id!);
          setArchived(false);
        },
      },
    );
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.screen}>
      <SubTopBar title={id ? "Change Site" : "New Site"} onBack={leave.back} />
      <FormScroll form={form} contentContainerStyle={styles.main}>
        {archived ? (
          <Text style={[parts.body, { color: c.label }]}>
            This Site is archived.
          </Text>
        ) : null}
        <TextField
          {...form.field("name")}
          label="Site name"
          hint='For example "House" or "Staff cottages"'
          value={d.name}
          onChange={set("name")}
          error={problems.name}
        />
        <AddressFields
          value={d.address}
          onChange={set("address")}
          learned={places}
          parts={["suburb", "city"]}
          errors={problems}
          order={form.field}
        />
        <MoreDetailsRow more={more} />
        <Button
          primary
          label={id ? "Save changes" : "Add Site"}
          onPress={saveTapped}
        />
        {id ? (
          archived ? (
            <Button
              label="Bring back from the archive"
              onPress={() => {
                p.unarchiveSite(id);
                setArchived(false);
                toast.show("The Site is back.");
              }}
            />
          ) : (
            <Button label="Archive Site" onPress={archive} />
          )
        ) : null}
      </FormScroll>
      <MoreDetailsSheet more={more}>
        <AddressFields
          value={d.address}
          onChange={set("address")}
          learned={places}
          parts={["lines", "building"]}
          errors={more.problems}
          focus={more.focus}
          order={sheet.field}
        />
        <TextField
          {...sheet.field("contactName")}
          label="Contact person at the Site"
          value={d.contactName}
          onChange={set("contactName")}
        />
        <TextField
          {...sheet.field("contactPhone")}
          label="Their phone"
          keyboardType="phone-pad"
          value={d.contactPhone}
          onChange={set("contactPhone")}
          error={sheetError("contactPhone")}
          autoFocus={more.focus === "contactPhone"}
        />
      </MoreDetailsSheet>
      {leave.view}
      {toast.view}
    </KeyboardAvoidingView>
  );
}
