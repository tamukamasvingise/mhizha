import { describe, expect, it } from "vitest";
import { emptyLine, summaryLines } from "../ui/detailsSummary";
import { noAddress, type SiteDetails } from ".";
import { siteMoreDetails } from "./siteMore";

const blank: SiteDetails = {
  name: "House",
  address: { ...noAddress, suburb: "Kamfinsa", city: "Harare" },
  contactName: "",
  contactPhone: "",
};

describe("the Site form's More details", () => {
  it("holds the street, building and contact person", () => {
    expect(emptyLine(siteMoreDetails(blank))).toBe(
      "Street address, building, contact person",
    );
  });

  it("sums up what was filled", () => {
    const d = {
      ...blank,
      address: {
        ...blank.address,
        lines: "8 Cambridge Close",
        building: "Unit 4",
      },
      contactName: "Mr Banda",
      contactPhone: "078 555 1212",
    };
    expect(summaryLines(siteMoreDetails(d))).toEqual([
      "8 Cambridge Close",
      "Unit 4",
      "Contact: Mr Banda, 078 555 1212",
    ]);
  });
});
