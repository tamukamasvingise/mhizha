// Addresses (spec: Addresses): Street address, Building or complex, Suburb and
// Town or city. Province and Country are never asked: picking a suggested
// Suburb fills them in unseen. Suggestions come from a list built into the app
// (data/suburbs.json, OpenStreetMap and GeoNames) and from every Suburb and
// Town pair the User typed before, so they work offline. Plain TypeScript.
import suburbs from "../../data/suburbs.json";

/** `lines` is the Street address; `building` the Building or complex. */
export type Address = {
  lines: string;
  building: string;
  suburb: string;
  city: string;
  province: string;
  country: string;
};
export const noAddress: Address = {
  lines: "",
  building: "",
  suburb: "",
  city: "",
  province: "",
  country: "",
};

/** The Country taken when an address is given without one. */
export const DEFAULT_COUNTRY = "Zimbabwe";

/** The street and building fields as a form names them, by the key a problem is filed under. */
export const STREET_FIELD = { key: "address.lines", label: "Street address" };
export const BUILDING_FIELD = {
  key: "address.building",
  label: "Building or complex",
};

/** A Suburb and the Town or city, Province and Country it is in. */
export type Place = Pick<Address, "suburb" | "city" | "province" | "country">;

const BUILT_IN: Place[] = suburbs.towns.flatMap((t) =>
  t.suburbs.map((suburb) => ({
    suburb,
    city: t.town,
    province: t.province,
    country: DEFAULT_COUNTRY,
  })),
);

const MAX_SUGGESTIONS = 6;
const key = (p: Place) =>
  `${p.suburb.trim().toLowerCase()}|${p.city.trim().toLowerCase()}`;

/**
 * The places whose Suburb matches what the User typed, from the start of the
 * name or of a word in it: the pairs they typed before first, then the
 * built-in list. A name in two towns gives both. Nothing under two letters.
 */
export function suggestPlaces(
  typed: string,
  learned: readonly Place[],
): Place[] {
  const t = typed.trim().toLowerCase();
  if (t.length < 2) return [];
  const rank = (p: Place): number => {
    const name = p.suburb.toLowerCase();
    if (name.startsWith(t)) return 0;
    return name.split(/[\s-]+/).some((w) => w.startsWith(t)) ? 1 : -1;
  };
  const seen = new Set<string>();
  const found: { p: Place; order: number }[] = [];
  for (const [i, list] of [learned, BUILT_IN].entries())
    for (const p of list) {
      const r = rank(p);
      if (r < 0 || seen.has(key(p))) continue;
      seen.add(key(p));
      found.push({ p, order: i * 2 + r });
    }
  return found
    .sort(
      (a, b) =>
        a.order - b.order ||
        a.p.suburb.localeCompare(b.p.suburb) ||
        a.p.city.localeCompare(b.p.city),
    )
    .slice(0, MAX_SUGGESTIONS)
    .map((x) => x.p);
}

/** A picked suggestion fills the Suburb and Town or city, and stores its Province and Country. */
export function pickPlace(a: Address, p: Place): Address {
  return {
    ...a,
    suburb: p.suburb,
    city: p.city,
    province: p.province,
    country: p.country || DEFAULT_COUNTRY,
  };
}

/** A change the User typed. A new Suburb or Town forgets the Province a pick stored, as it may no longer fit. */
export function editAddress(a: Address, change: Partial<Address>): Address {
  const moved =
    (change.suburb !== undefined && change.suburb !== a.suburb) ||
    (change.city !== undefined && change.city !== a.city);
  return { ...a, ...change, ...(moved ? { province: "" } : {}) };
}

// ISO 3166 codes a phone contact may give for its country: Zimbabwe, its
// neighbours, and a few others a contact is likely to give.
const COUNTRY_CODES: Record<string, string> = {
  zw: "Zimbabwe",
  zwe: "Zimbabwe",
  za: "South Africa",
  zaf: "South Africa",
  bw: "Botswana",
  bwa: "Botswana",
  mz: "Mozambique",
  moz: "Mozambique",
  zm: "Zambia",
  zmb: "Zambia",
  mw: "Malawi",
  mwi: "Malawi",
  na: "Namibia",
  nam: "Namibia",
  gb: "United Kingdom",
  gbr: "United Kingdom",
  us: "United States",
  usa: "United States",
};

/** A country as it is stored: "ZW" or "zwe" becomes "Zimbabwe"; a name, or a code not known, stays as given. */
export function countryName(raw: string): string {
  const v = raw.trim();
  return COUNTRY_CODES[v.toLowerCase()] ?? v;
}

/**
 * An address on one line in postal order, leaving out empty parts:
 * "Unit 4 Eastgate, 8 Cambridge Close, Kamfinsa, Harare". The Province never
 * prints; the Country only when it differs from the Business's own.
 */
export function addressLine(
  a: Address,
  homeCountry: string = DEFAULT_COUNTRY,
): string {
  const named = countryName(a.country);
  const country =
    named.toLowerCase() === countryName(homeCountry).toLowerCase() ? "" : named;
  return [a.building, a.lines, a.suburb, a.city, country]
    .map((x) => x.trim())
    .filter(Boolean)
    .join(", ");
}

/** "8 Cambridge Close, Kamfinsa": the street and Suburb, as the More details row shows an address. */
export function addressSummary(a: Address): string {
  return (
    [a.lines, a.suburb]
      .map((x) => x.trim())
      .filter(Boolean)
      .join(", ") || addressLine(a)
  );
}
