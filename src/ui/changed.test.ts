import { describe, expect, it } from "vitest";
import {
  noAddress,
  untagged,
  type CustomerDetails,
  type JobDetails,
  type SiteDetails,
} from "../people";
import { changed } from "./changed";

// The "changed" rule every form with a Save uses to decide whether Back asks
// "Discard your changes?" first.

const newCustomer: CustomerDetails = {
  kind: "person",
  name: "",
  phones: [untagged("")],
  whatsapp: "",
  email: "",
  address: noAddress,
  taxNumber: "",
};

describe("whether a form has changed", () => {
  it("has not changed when nothing was typed", () => {
    expect(changed(newCustomer, { ...newCustomer })).toBe(false);
  });

  it("has changed once a name is typed", () => {
    expect(changed(newCustomer, { ...newCustomer, name: "Tendai Moyo" })).toBe(
      true,
    );
  });

  it("has changed once a phone number is typed, deep in the list", () => {
    expect(
      changed(newCustomer, {
        ...newCustomer,
        phones: [untagged("0772 123 456")],
      }),
    ).toBe(true);
  });

  it("has changed once a second phone is added", () => {
    expect(
      changed(newCustomer, {
        ...newCustomer,
        phones: [untagged(""), untagged("")],
      }),
    ).toBe(true);
  });

  it("has changed when a part of the address is typed", () => {
    expect(
      changed(newCustomer, {
        ...newCustomer,
        address: { ...noAddress, suburb: "Avondale" },
      }),
    ).toBe(true);
  });

  it("has not changed when typing was taken back out", () => {
    const typed = { ...newCustomer, name: "T" };
    expect(changed(newCustomer, { ...typed, name: "" })).toBe(false);
  });

  it("ignores spaces alone around what was there", () => {
    const site: SiteDetails = {
      name: "House",
      address: noAddress,
      contactName: "",
      contactPhone: "",
    };
    expect(changed(site, { ...site, name: "House ", contactName: "  " })).toBe(
      false,
    );
  });

  it("has changed when a choice is changed", () => {
    const job: JobDetails = { title: "Borehole pump wiring", siteId: "s1" };
    expect(changed(job, { ...job, siteId: "s2" })).toBe(true);
    expect(changed(job, { ...job })).toBe(false);
  });

  it("has changed when a tick or a person/organisation switch is changed", () => {
    expect(changed({ asCredit: false }, { asCredit: true })).toBe(true);
    expect(changed(newCustomer, { ...newCustomer, kind: "organisation" })).toBe(
      true,
    );
  });

  it("compares ticked sets by what is in them", () => {
    expect(
      changed({ ticked: new Set(["a", "b"]) }, { ticked: new Set(["b", "a"]) }),
    ).toBe(false);
    expect(
      changed({ ticked: new Set(["a"]) }, { ticked: new Set(["a", "b"]) }),
    ).toBe(true);
  });
});
