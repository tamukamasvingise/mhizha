// Phone numbers (spec: Phone numbers): a number is stored as typed, and
// compared as digits in international form, using the Customer's country for a
// number written without its code. Plain TypeScript.
import { countryName, DEFAULT_COUNTRY } from "./address";

/** A country's calling code and how many digits follow it, leaving out the leading 0. */
type Plan = { country: string; code: string; min: number; max: number };

// Zimbabwe, its neighbours, and the other countries a contact is likely to give.
const PLANS: Plan[] = [
  { country: "Zimbabwe", code: "263", min: 7, max: 10 },
  { country: "South Africa", code: "27", min: 9, max: 9 },
  { country: "Botswana", code: "267", min: 7, max: 8 },
  { country: "Mozambique", code: "258", min: 8, max: 9 },
  { country: "Zambia", code: "260", min: 9, max: 9 },
  { country: "Malawi", code: "265", min: 7, max: 9 },
  { country: "Namibia", code: "264", min: 7, max: 10 },
  { country: "United Kingdom", code: "44", min: 9, max: 10 },
  { country: "United States", code: "1", min: 10, max: 10 },
];

// Any phone number in the world: at most 15 digits with its code (ITU E.164).
const ANY = { min: 7, max: 15 };

const planFor = (country: string): Plan | undefined => {
  const name = countryName(
    country.trim() === "" ? DEFAULT_COUNTRY : country,
  ).toLowerCase();
  return PLANS.find((p) => p.country.toLowerCase() === name);
};

const planByCode = (digits: string): Plan | undefined =>
  PLANS.find((p) => digits.startsWith(p.code));

const digitsOf = (raw: string) => raw.replace(/\D/g, "");

/** The digits after a + or 00, or null when the number is written without its code. */
function withCode(raw: string): string | null {
  const digits = digitsOf(raw);
  if (raw.trim().startsWith("+")) return digits;
  if (digits.startsWith("00")) return digits.slice(2);
  return null;
}

/**
 * The number as digits in international form: "0772 123 456", "+263772123456"
 * and "772123456" in Zimbabwe all give "263772123456". A number with no code
 * takes `country`'s (Zimbabwe when none is given); in a country Mhizha does not
 * know, it stays as typed.
 */
export function worldDigits(raw: string, country: string): string {
  const coded = withCode(raw);
  if (coded !== null) return coded;
  const digits = digitsOf(raw);
  const plan = planFor(country);
  if (!plan) return digits;
  if (digits.startsWith("0")) return plan.code + digits.slice(1);
  if (
    digits.startsWith(plan.code) &&
    digits.length - plan.code.length >= plan.min
  )
    return digits;
  return plan.code + digits;
}

/** True when the two are the same number, however each was written. */
export function sameNumber(a: string, b: string, country: string): boolean {
  const x = worldDigits(a, country);
  return x !== "" && x === worldDigits(b, country);
}

/**
 * True when `search` is the stored number or part of it. A search that starts
 * with +, 00 or 0 is read as the start of a whole number; other digits can be
 * any part of it.
 */
export function numberHas(
  stored: string,
  search: string,
  country: string,
): boolean {
  const digits = digitsOf(search);
  if (digits === "") return false;
  const whole = withCode(search) !== null || digits.startsWith("0");
  return worldDigits(stored, country).includes(
    whole ? worldDigits(search, country) : digits,
  );
}

const EXAMPLE = "Check it, for example 077 123 4567.";

/** Why the number has too few or too many digits for its country, or null when its length is plausible. */
export function lengthProblem(raw: string, country: string): string | null {
  if (raw.trim() === "") return null;
  const coded = withCode(raw);
  const plan = coded !== null ? planByCode(coded) : planFor(country);
  const count = plan
    ? worldDigits(raw, country).length - plan.code.length
    : (coded ?? digitsOf(raw)).length;
  const { min, max } = plan ?? ANY;
  const where = plan ? ` for ${plan.country}` : "";
  if (count < min) return `This number is too short${where}. ${EXAMPLE}`;
  if (count > max) return `This number is too long${where}. ${EXAMPLE}`;
  return null;
}
