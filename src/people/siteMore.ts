// The Site form's More details (spec: Fields per form): the Site name, Suburb
// and Town or city are open; the rest sits behind the row. Plain TypeScript.
import type { DetailGroup } from '../ui/detailsSummary';
import type { SiteDetails } from '.';

/** The groups behind the Site form's More details row, in the order the sheet shows them. */
export function siteMoreDetails(d: SiteDetails): DetailGroup[] {
  const contact = [d.contactName.trim(), d.contactPhone.trim()].filter(Boolean).join(', ');
  return [
    { name: 'street address', summary: d.address.lines.trim(), fields: [{ key: 'address.lines', label: 'Street address' }] },
    { name: 'building', summary: d.address.building.trim(), fields: [{ key: 'address.building', label: 'Building or complex' }] },
    {
      name: 'contact person',
      summary: contact ? `Contact: ${contact}` : '',
      fields: [
        { key: 'contactName', label: 'Contact person at the Site' },
        { key: 'contactPhone', label: 'Their phone' },
      ],
    },
  ];
}
