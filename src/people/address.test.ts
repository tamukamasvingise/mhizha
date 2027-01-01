import { describe, expect, it } from "vitest";
import { addressLine, noAddress, type Address } from ".";
import { editAddress, pickPlace, suggestPlaces } from "./address";

const address = (a: Partial<Address>): Address => ({ ...noAddress, ...a });

describe("Suburb suggestions", () => {
  it("suggest matching suburbs from the built-in list with their towns", () => {
    expect(suggestPlaces("greend", [])).toContainEqual({
      suburb: "Greendale",
      city: "Harare",
      province: "Harare",
      country: "Zimbabwe",
    });
  });

  it("offer both towns where a name is in two", () => {
    const towns = suggestPlaces("Hillside", [])
      .filter((p) => p.suburb === "Hillside")
      .map((p) => p.city);
    expect(towns.sort()).toEqual(["Bulawayo", "Harare"]);
  });

  it("match a word inside the name too", () => {
    expect(suggestPlaces("norah", []).map((p) => p.suburb)).toContain(
      "Glen Norah",
    );
  });

  it("wait for two letters", () => {
    expect(suggestPlaces("g", [])).toEqual([]);
    expect(suggestPlaces("  ", [])).toEqual([]);
  });

  it("learn the Suburb and Town pairs typed before, offered first", () => {
    const learned = [
      { suburb: "Kamfinsa", city: "Harare", province: "", country: "Zimbabwe" },
    ];
    expect(suggestPlaces("kam", learned)[0]).toEqual(learned[0]);
    const greendale = [
      {
        suburb: "Greendale",
        city: "Harare",
        province: "Harare",
        country: "Zimbabwe",
      },
    ];
    expect(
      suggestPlaces("Greendale", greendale).filter(
        (p) => p.suburb === "Greendale",
      ),
    ).toHaveLength(1);
  });

  it("offer nothing for a suburb in neither list", () => {
    expect(suggestPlaces("Zzyzx", [])).toEqual([]);
  });
});

describe("Picking a suggestion", () => {
  it("fills Town or city and keeps Province and Country, leaving the street alone", () => {
    const picked = pickPlace(
      address({ lines: "8 Cambridge Close", suburb: "Green" }),
      {
        suburb: "Greendale",
        city: "Harare",
        province: "Harare",
        country: "Zimbabwe",
      },
    );
    expect(picked).toEqual(
      address({
        lines: "8 Cambridge Close",
        suburb: "Greendale",
        city: "Harare",
        province: "Harare",
        country: "Zimbabwe",
      }),
    );
  });

  it("typing the Suburb or Town again forgets the Province it stored", () => {
    const picked = address({
      suburb: "Greendale",
      city: "Harare",
      province: "Harare",
      country: "Zimbabwe",
    });
    expect(editAddress(picked, { suburb: "Kamfinsa" }).province).toBe("");
    expect(editAddress(picked, { city: "Ruwa" }).province).toBe("");
    expect(editAddress(picked, { lines: "Stand 4521" })).toEqual({
      ...picked,
      lines: "Stand 4521",
    });
  });
});

describe("An address on one line", () => {
  it("reads in postal order and leaves out empty parts", () => {
    expect(
      addressLine(
        address({
          building: "Unit 4 Eastgate",
          lines: "8 Cambridge Close",
          suburb: "Kamfinsa",
          city: "Harare",
          province: "Harare",
          country: "Zimbabwe",
        }),
      ),
    ).toBe("Unit 4 Eastgate, 8 Cambridge Close, Kamfinsa, Harare");
    expect(
      addressLine(address({ lines: "Stand 4521", city: "Chinhoyi" })),
    ).toBe("Stand 4521, Chinhoyi");
    expect(addressLine(noAddress)).toBe("");
  });

  it("prints the Country only when it differs from the Business’s", () => {
    const a = address({
      suburb: "Sandton",
      city: "Johannesburg",
      province: "Gauteng",
      country: "South Africa",
    });
    expect(addressLine(a)).toBe("Sandton, Johannesburg, South Africa");
    expect(addressLine(a, "South Africa")).toBe("Sandton, Johannesburg");
  });
});
