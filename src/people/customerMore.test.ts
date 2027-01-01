import { describe, expect, it } from "vitest";
import {
  emptyLine,
  rowProblem,
  sheetProblems,
  summaryLines,
} from "../ui/detailsSummary";
import { customerProblems, noAddress, untagged, type CustomerDetails } from ".";
import { customerMoreDetails } from "./customerMore";

const blank: CustomerDetails = {
  kind: "person",
  name: "Tendai Moyo",
  phones: [untagged("077 123 4567")],
  whatsapp: "",
  email: "",
  address: noAddress,
  taxNumber: "",
};
const extra = { firstSiteName: "", note: "" };

describe("A Customer's More details", () => {
  it("names everything behind the row on a new Customer", () => {
    expect(emptyLine(customerMoreDetails(blank, extra, true))).toBe(
      "Company, WhatsApp, email, address, tax number, first Site, note",
    );
  });

  it("leaves out the first Site and note when changing a Customer", () => {
    expect(emptyLine(customerMoreDetails(blank, extra, false))).toBe(
      "Company, WhatsApp, email, address, tax number",
    );
  });

  it("sums up what was filled, in field order", () => {
    const d: CustomerDetails = {
      ...blank,
      email: "tendai@example.com",
      address: {
        ...noAddress,
        lines: "12 Mbuya Nehanda Street",
        suburb: "Avondale",
      },
      taxNumber: "BP 1234",
    };
    expect(
      summaryLines(
        customerMoreDetails(
          d,
          { firstSiteName: "", note: "Prefers WhatsApp" },
          true,
        ),
      ),
    ).toEqual([
      "tendai@example.com",
      "12 Mbuya Nehanda Street, Avondale",
      "Tax BP 1234",
      "and 1 more",
    ]);
  });

  it("sums up an address by its street and Suburb", () => {
    const address = {
      ...noAddress,
      building: "Unit 4",
      lines: "8 Cambridge Close",
      suburb: "Kamfinsa",
      city: "Harare",
      country: "Zimbabwe",
    };
    expect(
      summaryLines(customerMoreDetails({ ...blank, address }, extra, false)),
    ).toEqual(["8 Cambridge Close, Kamfinsa"]);
    expect(
      summaryLines(
        customerMoreDetails(
          { ...blank, address: { ...noAddress, city: "Ruwa" } },
          extra,
          false,
        ),
      ),
    ).toEqual(["Ruwa"]);
  });

  it("says when the Customer is a company or organisation", () => {
    const lines = summaryLines(
      customerMoreDetails(
        { ...blank, kind: "organisation", whatsapp: "0771234567" },
        extra,
        true,
      ),
    );
    expect(lines).toEqual(["Company or organisation", "WhatsApp 0771234567"]);
  });

  it("shows the first Site by its name", () => {
    expect(
      summaryLines(
        customerMoreDetails(blank, { firstSiteName: "House", note: "" }, true),
      ),
    ).toEqual(["First Site: House"]);
  });

  it("marks a wrong email for the row, and nothing for the open fields", () => {
    const groups = customerMoreDetails(
      { ...blank, name: "", email: "tendai@" },
      extra,
      true,
    );
    const problems = sheetProblems(
      groups,
      customerProblems({ ...blank, name: "", email: "tendai@" }),
    );
    expect(Object.keys(problems)).toEqual(["email"]);
    expect(rowProblem(groups, problems)?.text).toBe("Check Email");
  });
});
