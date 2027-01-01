import { describe, expect, it } from "vitest";
import { fromContact, readContact, type PhoneContacts } from "./fromContact";

describe("filling in a new Customer from a phone contact", () => {
  it("takes the name and the number picked, untagged", () => {
    expect(
      fromContact({ name: " Tendai Moyo ", number: " 077 123 4567 " }),
    ).toEqual({
      name: "Tendai Moyo",
      phones: [{ number: "077 123 4567", tag: "" }],
    });
  });

  it("leaves out what the contact lacks, so what was typed stays", () => {
    expect(fromContact({ name: null, number: "077 123 4567" })).toEqual({
      phones: [{ number: "077 123 4567", tag: "" }],
    });
    expect(fromContact({ name: "Chipo", number: " " })).toEqual({
      name: "Chipo",
    });
    expect(
      fromContact(
        { name: "Chipo", number: null },
        { emails: [" "], addresses: [] },
      ),
    ).toEqual({ name: "Chipo" });
  });
});

const tendai = { id: "42", name: "Tendai Moyo", number: "077 123 4567" };
const details = {
  emails: ["", " tendai@example.com "],
  addresses: [
    {
      street: " 8 Cambridge Close ",
      city: "Harare",
      region: "Harare Province",
      country: "ZW",
    },
  ],
};

/** A phone whose User picks `picked` and answers the contacts permission with `granted`. */
function phone(picked: typeof tendai | null, granted: boolean) {
  const asked: string[] = [];
  const p: PhoneContacts = {
    pick: async () => picked,
    askToRead: async () => {
      asked.push("read");
      return granted;
    },
    details: async (id) => {
      if (!granted) throw new Error("not allowed");
      asked.push(`details ${id}`);
      return details;
    },
  };
  return { p, asked };
}

describe("picking a contact, then asking to read it", () => {
  it("fills name, phone, email and address when the User allows contacts", async () => {
    const { p, asked } = phone(tendai, true);
    expect(await readContact(p)).toEqual({
      name: "Tendai Moyo",
      phones: [{ number: "077 123 4567", tag: "" }],
      email: "tendai@example.com",
      address: {
        lines: "8 Cambridge Close",
        building: "",
        suburb: "",
        city: "Harare",
        province: "Harare Province",
        country: "Zimbabwe",
      },
    });
    expect(asked).toEqual(["read", "details 42"]);
  });

  it("fills name and phone only when the User refuses, with no error", async () => {
    const { p } = phone(tendai, false);
    expect(await readContact(p)).toEqual({
      name: "Tendai Moyo",
      phones: [{ number: "077 123 4567", tag: "" }],
    });
  });

  it("changes nothing and asks nothing when the User backs out of the picker", async () => {
    const { p, asked } = phone(null, true);
    expect(await readContact(p)).toBeNull();
    expect(asked).toEqual([]);
  });
});
