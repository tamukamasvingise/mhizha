import { useState } from "react";
import { KeyboardAvoidingView } from "react-native";
import { FormScroll, useFormFocus } from "../../ui/forms";
import { Button, SubTopBar } from "../../ui/parts";
import { Choice, TextField } from "../../ui/fields";
import type { JobDetails } from "..";
import { styles, usePeople, type Nav } from "./common";
import { useProblems } from "../../ui/problems";
import { useAskBeforeLeaving } from "../../ui/leave";

// Adding or changing a Job: what the work is, and at which of the Customer's Sites.

export function JobForm({
  customerId,
  id,
  nav,
}: {
  customerId: string;
  id?: string;
  nav: Nav;
}) {
  const p = usePeople();
  const { problems, attempt } = useProblems();
  const sites = p.sites(customerId);
  const [d, setD] = useState<JobDetails>(() => {
    if (!id) return { title: "", siteId: sites[0]?.id ?? "" };
    const j = p.job(id);
    return { title: j.title, siteId: j.siteId };
  });
  const leave = useAskBeforeLeaving(d, nav.back);
  // A Job's own Site stays offered even if it has since been archived.
  const current =
    id && !sites.some((s) => s.id === d.siteId) ? [p.site(d.siteId)] : [];
  const options = [...sites, ...current].map((s) => ({
    value: s.id,
    label: s.archived ? `${s.name} (archived)` : s.name,
  }));

  const save = () =>
    attempt(
      () => {
        if (id) {
          p.updateJob(id, d);
          nav.back();
        } else nav.replace({ screen: "job", id: p.addJob(customerId, d) });
      },
      { refused: (wrong) => form.showFirst(wrong) },
    );
  const form = useFormFocus(["title", "siteId"], save, ["siteId"]);

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.screen}>
      <SubTopBar title={id ? "Change Job" : "New Job"} onBack={leave.back} />
      <FormScroll form={form} contentContainerStyle={styles.main}>
        <TextField
          {...form.field("title")}
          label="What is the work?"
          hint='For example "Borehole pump wiring"'
          value={d.title}
          onChange={(title) => setD({ ...d, title })}
          error={problems.title}
          autoFocus={!id}
        />
        <Choice
          boxRef={form.place("siteId")}
          label="At which Site?"
          options={options}
          value={d.siteId}
          onChange={(siteId) => setD({ ...d, siteId })}
          error={problems.siteId}
        />
        <Button
          primary
          label={id ? "Save changes" : "Add Job"}
          onPress={save}
        />
      </FormScroll>
      {leave.view}
    </KeyboardAvoidingView>
  );
}
