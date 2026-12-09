// The Customer form's More details (spec: Fields per form): everything but the
// name and phone sits behind the row. Plain TypeScript, free of React.
import type { DetailGroup } from '../ui/detailsSummary';
import type { CustomerDetails } from '.';
import { addressSummary } from './address';

import { customerProblems } from '.';
import { cleanPhones } from './phones';

export { customerProblems };

/** What the Customer form must have fixed: the Customer's own checks, and a phone number. */
export function customerFormProblems(d: CustomerDetails): Record<string, string> {
  const problems = customerProblems(d);
  if (cleanPhones(d.phones).length === 0 && !problems['phones.0']) problems['phones.0'] = 'Enter a phone number.';
  return problems;
}

/** A new Customer's first Site and note, which only the New Customer form asks for. */
export type CustomerExtras = { firstSiteName: string; note: string };

/** The groups behind the Customer form's More details row, in the order the sheet shows them. */
export function customerMoreDetails(d: CustomerDetails, extras: CustomerExtras, isNew: boolean): DetailGroup[] {
  const groups: DetailGroup[] = [
    {
      name: 'company',
      summary: d.kind === 'organisation' ? 'Company or organisation' : '',
      fields: [{ key: 'kind', label: 'Company or organisation' }],
    },
    {
      name: 'WhatsApp',
      summary: d.whatsapp.trim() ? `WhatsApp ${d.whatsapp.trim()}` : '',
      fields: [{ key: 'whatsapp', label: 'WhatsApp number' }],
    },
    { name: 'email', summary: d.email.trim(), fields: [{ key: 'email', label: 'Email' }] },
    {
      name: 'address',
      summary: addressSummary(d.address),
      fields: [
        { key: 'address.lines', label: 'Street address' },
        { key: 'address.building', label: 'Building or complex' },
        { key: 'address.suburb', label: 'Suburb' },
        { key: 'address.city', label: 'Town or city' },
      ],
    },
    {
      name: 'tax number',
      summary: d.taxNumber.trim() ? `Tax ${d.taxNumber.trim()}` : '',
      fields: [{ key: 'taxNumber', label: 'Tax number' }],
    },
  ];
  if (!isNew) return groups;
  return [
    ...groups,
    {
      name: 'first Site',
      summary: extras.firstSiteName.trim() ? `First Site: ${extras.firstSiteName.trim()}` : '',
      fields: [{ key: 'firstSiteName', label: 'First Site' }],
    },
    { name: 'note', summary: extras.note.trim(), fields: [{ key: 'note', label: 'Note' }] },
  ];
}
