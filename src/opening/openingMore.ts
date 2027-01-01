// The Opening balance form's More details (spec: Fields per form): the earlier
// invoice's number and date, a Note and the Job sit on its second page. Plain
// TypeScript, free of React.
import { shortDate } from "../dates";
import { summaryOf, type DetailGroup } from "../ui/detailsSummary";
import type { OpeningKind } from ".";

/** The groups behind the row, in the order the second page shows them. A Credit's note stays open, as "What the money was for". */
export function openingMoreDetails(d: {
  kind: OpeningKind;
  oldNumber: string;
  oldDate: string;
  note: string;
  jobTitle: string;
}): DetailGroup[] {
  const groups: DetailGroup[] = [
    {
      name: "invoice number",
      summary: summaryOf("Invoice ", d.oldNumber),
      fields: [{ key: "oldNumber", label: "Invoice number" }],
    },
    {
      name: "date",
      summary: d.oldDate ? `Dated ${shortDate(d.oldDate)}` : "",
      fields: [{ key: "oldDate", label: "Invoice date" }],
    },
  ];
  if (d.kind === "owed")
    groups.push({
      name: "note",
      summary: d.note.trim(),
      fields: [{ key: "note", label: "Note" }],
    });
  groups.push({
    name: "Job",
    summary: summaryOf("Job: ", d.jobTitle),
    fields: [{ key: "jobId", label: "Job" }],
  });
  return groups;
}
