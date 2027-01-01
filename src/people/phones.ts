// Phone lists (Business, Customer and User): each number with an optional tag
// saying what kind of number it is. Mhizha never fills a tag in by itself.

/** A number and its tag; an empty tag means none. */
export type Phone = { number: string; tag: string };

/** The tags offered. "Other" stores the word the User types instead. */
export const PHONE_TAGS = [
  "Mobile",
  "Business",
  "Direct line",
  "Home",
] as const;

/** A number with no tag. */
export const untagged = (number: string): Phone => ({ number, tag: "" });

/** Trims each number and tag and drops entries with no number, keeping the User's order. */
export function cleanPhones(list: readonly Phone[]): Phone[] {
  return list
    .map((p) => ({ number: p.number.trim(), tag: p.tag.trim() }))
    .filter((p) => p.number !== "");
}

/** One number as printed: its tag in front when it has one ("Business 024 270 1234"). */
export function phoneText(p: Phone): string {
  return p.tag ? `${p.tag} ${p.number}` : p.number;
}

/** Every number with its tag in front, as Documents print them: "Business 024 270 1234 · 077 123 4567". */
export function phonesLine(list: readonly Phone[]): string {
  return cleanPhones(list).map(phoneText).join(" · ");
}

/** A stored phone list read back. */
export function readPhones(json: string): Phone[] {
  return (JSON.parse(json) as Phone[]).map((p) => ({
    number: String(p.number),
    tag: String(p.tag ?? ""),
  }));
}

/** What the Tag sheet offers: no tag, one of the tags, or Other with a typed word. */
export type TagChoice = "" | (typeof PHONE_TAGS)[number] | "Other";

/** The tag a choice in the Tag sheet gives. Other with no word typed is no tag. */
export function tagFrom(choice: TagChoice, other: string): string {
  return choice === "Other" ? other.trim() : choice;
}

/** A stored tag as the Tag sheet shows it: a word not in the list is Other. */
export function tagChoice(tag: string): { choice: TagChoice; other: string } {
  if (tag === "") return { choice: "", other: "" };
  const listed = PHONE_TAGS.find((t) => t === tag);
  return listed
    ? { choice: listed, other: "" }
    : { choice: "Other", other: tag };
}
