import { beforeEach, describe, expect, it } from "vitest";
import { InputError } from "../core";
import type { Db } from "../db";
import { documents } from "../documents";
import { openingBalances } from "../opening";
import { noAddress, people } from "../people";
import { untagged } from "../people/phones";
import { freshDb } from "../testing";
import {
  businessSetUpProblems,
  needsOpeningQuestion,
  notFinishedLine,
  saveYourProfile,
  saveYourBusiness,
  setupCard,
} from "./finishing";
import { finishQuickStart, startWithUser } from "./quickStart";
import {
  businessDetails,
  saveBusinessDetails,
  saveFile,
  setStartDate,
  startDate,
  startDateLocked,
  flag,
  setFlag,
} from "./store";
import { setSignature, theUser } from "./user";

const TODAY = "2026-12-09";
let db: Db;
beforeEach(() => {
  db = freshDb(() => Date.UTC(2026, 11, 9, 12));
  startWithUser(
    db,
    { name: "Tendai Moyo", phones: [untagged("077 123 4567")] },
    TODAY,
  );
  finishQuickStart(db, false);
});

const ownBusiness = () => ({
  ...businessDetails(db)!,
  name: "Demo Building Services",
  phones: [{ number: "024 270 1234", tag: "Business" }],
  address: {
    ...businessDetails(db)!.address,
    lines: "8 Cambridge Close",
    suburb: "Kamfinsa",
    city: "Harare",
  },
});

const ticks = () =>
  Object.fromEntries(setupCard(db).items.map((x) => [x.id, x.done]));

describe("the Finish setting up card", () => {
  it("lists Set up your Business, Your profile, Logo and colours, How Customers pay you, none done after the quick start", () => {
    const card = setupCard(db);
    expect(card.show).toBe(true);
    expect(card.items.map((x) => [x.title, x.done])).toEqual([
      ["Set up your Business", false],
      ["Your profile", false],
      ["Logo and colours", false],
      ["How Customers pay you", false],
    ]);
  });

  it("ticks Set up your Business once its own name, phone and address are saved", () => {
    saveYourBusiness(db, ownBusiness(), TODAY);
    expect(ticks().business).toBe(true);
    expect(flag(db, "businessSetUp")).toBe(true);
  });

  it("ticks Your profile once the signature is drawn", () => {
    setSignature(
      db,
      saveFile(db, {
        kind: "signature",
        path: "files/s.svg",
        checksum: "ab",
        size: 9,
      }),
    );
    expect(ticks().you).toBe(true);
  });

  it("ticks Logo and colours once a logo or a colour of their own is saved", () => {
    saveBusinessDetails(
      db,
      { ...businessDetails(db)!, brandColour: "#0F766E" },
      TODAY,
    );
    expect(ticks().look).toBe(true);
  });

  it("ticks How Customers pay you once any payment detail is saved", () => {
    saveBusinessDetails(
      db,
      { ...businessDetails(db)!, mobileMoney: "EcoCash 077 123 4567" },
      TODAY,
    );
    expect(ticks().payment).toBe(true);
  });

  it("goes when all four are done", () => {
    saveYourBusiness(db, ownBusiness(), TODAY);
    setSignature(
      db,
      saveFile(db, {
        kind: "signature",
        path: "files/s.svg",
        checksum: "ab",
        size: 9,
      }),
    );
    saveBusinessDetails(
      db,
      { ...businessDetails(db)!, brandColour: "#0F766E", bankName: "CBZ" },
      TODAY,
    );
    expect(setupCard(db).show).toBe(false);
  });

  it("goes for good on Hide, and Settings then names what is not finished", () => {
    expect(notFinishedLine(db)).toBeNull();
    saveBusinessDetails(
      db,
      { ...businessDetails(db)!, bankName: "CBZ" },
      TODAY,
    );
    setFlag(db, "setupCardHidden", true);
    expect(setupCard(db).show).toBe(false);
    expect(notFinishedLine(db)).toBe(
      "Not finished: Business details, signature, logo",
    );
  });
});

describe("Set up your Business", () => {
  it("needs its own name, a phone, and the street, suburb and town", () => {
    const empty = {
      ...ownBusiness(),
      name: " ",
      phones: [],
      address: {
        lines: "",
        building: "",
        suburb: "",
        city: "",
        province: "",
        country: "Zimbabwe",
      },
    };
    expect(Object.keys(businessSetUpProblems(empty)).sort()).toEqual([
      "address.city",
      "address.lines",
      "address.suburb",
      "name",
      "phones",
    ]);
    expect(() => saveYourBusiness(db, empty, TODAY)).toThrow(InputError);
    expect(flag(db, "businessSetUp")).toBe(false);
  });

  it("stops the User standing in for the Business", () => {
    saveYourBusiness(db, ownBusiness(), TODAY);
    saveYourProfile(db, { ...theUser(db)!, name: "Tendai M. Moyo" }, TODAY);
    expect(businessDetails(db)?.name).toBe("Demo Building Services");
  });

  it("asks about Opening balances once, after it is first saved", () => {
    expect(needsOpeningQuestion(db)).toBe(false);
    saveYourBusiness(db, ownBusiness(), TODAY);
    expect(needsOpeningQuestion(db)).toBe(true);
    setFlag(db, "openingQuestionAsked", true);
    saveYourBusiness(db, { ...ownBusiness(), name: "Demo Builders" }, TODAY);
    expect(needsOpeningQuestion(db)).toBe(false);
  });
});

describe("Settings › You", () => {
  it("changes the User, and the Business with them until it is set up", () => {
    saveYourProfile(
      db,
      { ...theUser(db)!, name: "Tendai M. Moyo", position: "Director" },
      TODAY,
    );
    expect(theUser(db)).toMatchObject({
      name: "Tendai M. Moyo",
      position: "Director",
    });
    expect(businessDetails(db)?.name).toBe("Tendai M. Moyo");
  });
});

describe("the Start date", () => {
  it("can change until the first Document is issued", () => {
    expect(startDateLocked(db)).toBe(false);
    const p = people(db, () => TODAY);
    const c = p.addCustomer({
      kind: "person",
      name: "Rudo Banda",
      phones: [untagged("077 765 4321")],
      whatsapp: "",
      email: "",
      address: { ...noAddress, city: "Harare" },
      taxNumber: "",
      firstSiteName: "Home",
      note: "",
    });
    const d = documents(db, () => Date.UTC(2026, 11, 9, 12));
    const id = d.newInvoice(c);
    d.setJob(id, p.addJob(c, { title: "Geyser", siteId: p.sites(c)[0]!.id }));
    d.setLines(id, [
      {
        priceListItemId: null,
        description: "Labour",
        unit: "day",
        quantity: 1_000,
        unitPrice: 4_500,
      },
    ]);
    // Nothing is issued without the User's signature.
    setSignature(
      db,
      saveFile(db, {
        kind: "signature",
        path: "files/s.svg",
        checksum: "ab",
        size: 9,
      }),
    );
    d.issue(id);
    expect(startDateLocked(db)).toBe(true);
    expect(() => setStartDate(db, "2026-12-01", TODAY)).toThrow(InputError);
    expect(startDate(db)).toBe(TODAY);
  });

  it("can change until the first Opening balance is added", () => {
    const p = people(db, () => TODAY);
    const c = p.addCustomer({
      kind: "person",
      name: "Rudo Banda",
      phones: [untagged("077 765 4321")],
      whatsapp: "",
      email: "",
      address: noAddress,
      taxNumber: "",
      firstSiteName: "Home",
      note: "",
    });
    openingBalances(db, () => Date.UTC(2026, 11, 9, 12)).add({
      customerId: c,
      kind: "owed",
      oldNumber: "",
      oldDate: null,
      amount: 5_000,
      note: "",
      jobId: null,
    });
    expect(startDateLocked(db)).toBe(true);
    expect(() => setStartDate(db, "2026-12-01", TODAY)).toThrow(InputError);
  });
});
