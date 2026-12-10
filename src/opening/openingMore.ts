// The Opening balance form's More details (spec: Fields per form): the old
// invoice's number and date, a Note and the Job sit on its second page. Plain
// TypeScript, free of React.
import { shortDate } from '../dates';
import type { DetailGroup } from '../ui/detailsSummary';
import type { OpeningKind } from '.';

/** The groups behind the row, in the order the second page shows them. A Credit's note stays open, as "What the money was for". */
export function openingMoreDetails(d: { kind: OpeningKind; oldNumber: string; oldDate: string; note: string; jobTitle: string }): DetailGroup[] {
  const groups: DetailGroup[] = [
    {
      name: 'old invoice number',
      summary: d.oldNumber.trim() ? `Invoice ${d.oldNumber.trim()}` : '',
      fields: [{ key: 'oldNumber', label: 'Old invoice number' }],
    },
    { name: 'date', summary: d.oldDate ? `Dated ${shortDate(d.oldDate)}` : '', fields: [{ key: 'oldDate', label: 'Date of the old invoice' }] },
  ];
  if (d.kind === 'owed') groups.push({ name: 'note', summary: d.note.trim(), fields: [{ key: 'note', label: 'Note' }] });
  groups.push({ name: 'Job', summary: d.jobTitle ? `Job: ${d.jobTitle}` : '', fields: [{ key: 'jobId', label: 'Job' }] });
  return groups;
}
