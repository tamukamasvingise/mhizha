// The Site form's More details (spec: Fields per form): the Site name, Suburb
// and Town or city are open; the rest sits behind the row. Plain TypeScript.
import { summaryOf, type DetailGroup } from "../ui/detailsSummary";
import type { SiteDetails } from ".";
import { BUILDING_FIELD, STREET_FIELD } from "./address";

/** The groups behind the Site form's More details row, in the order the sheet shows them. */
export function siteMoreDetails(d: SiteDetails): DetailGroup[] {
  const contact = [d.contactName.trim(), d.contactPhone.trim()]
    .filter(Boolean)
    .join(", ");
  return [
    {
      name: "street address",
      summary: d.address.lines.trim(),
      fields: [STREET_FIELD],
    },
    {
      name: "building",
      summary: d.address.building.trim(),
      fields: [BUILDING_FIELD],
    },
    {
      name: "contact person",
      summary: summaryOf("Contact: ", contact),
      fields: [
        { key: "contactName", label: "Contact person at the Site" },
        { key: "contactPhone", label: "Their phone" },
      ],
    },
  ];
}
