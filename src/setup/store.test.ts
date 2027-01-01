import { beforeEach, describe, expect, it } from "vitest";
import { InputError } from "../core";
import { openDatabase, steps, type Db } from "../db";
import { nodePlatform } from "../db/node";
import {
  businessDetails,
  flag,
  setFlag,
  type FlagName,
  choosePeriod,
  emptyBusiness,
  finishSetup,
  periodSetting,
  problemsWith,
  paymentDueDays,
  quotationValidDays,
  saveBusinessDetails,
  saveFile,
  setStartDate,
  setupStatus,
  startDate,
  startNew,
  type BusinessDetails,
} from "./store";
import { untagged } from "../people/phones";
import { addressLine, noAddress } from "../people";

let counter = 0;
const random = (n: number) => {
  let c = ++counter;
  const b = new Uint8Array(n);
  for (let i = n - 1; i >= 0; i--) {
    b[i] = c % 256;
    c = Math.floor(c / 256);
  }
  return b;
};

let db: Db;
beforeEach(() => {
  const opened = openDatabase({
    platform: nodePlatform(),
    appVersion: "1.0.0",
    clock: () => Date.UTC(2026, 10, 27, 12),
    random,
  });
  if (!opened.ok) throw new Error(opened.problem);
  db = opened.db;
});

const TODAY = "2026-11-27";
const demo: BusinessDetails = {
  ...emptyBusiness(),
  name: "Demo Building Services",
  whatWeDo: "Plumbing, tiling and building",
  phones: [{ number: "+263 77 123 4567", tag: "Business" }],
  email: "demo@example.com",
  address: {
    lines: "12 Example Road",
    building: "",
    suburb: "Avondale",
    city: "Harare",
    province: "Harare",
    country: "Zimbabwe",
  },
};

describe("first open", () => {
  it("is a new install until the records are started", () => {
    expect(setupStatus(db)).toBe("new");
    startNew(db, TODAY);
    expect(setupStatus(db)).toBe("started");
  });

  it("is set up once the wizard finishes, and stays so", () => {
    startNew(db, TODAY);
    saveBusinessDetails(db, demo, TODAY);
    finishSetup(db);
    expect(setupStatus(db)).toBe("done");
  });

  it("cannot finish without the Business name", () => {
    startNew(db, TODAY);
    expect(() => finishSetup(db)).toThrow(InputError);
  });
});

describe("Business details", () => {
  beforeEach(() => startNew(db, TODAY));

  it("need a name, and a valid email when one is given", () => {
    expect(problemsWith(emptyBusiness())).toEqual({
      name: "Enter the name of your business.",
    });
    expect(problemsWith({ ...demo, email: "demo at example" })).toEqual({
      email: "Enter an email like name@example.com, or leave it empty.",
    });
    expect(problemsWith({ ...demo, brandColour: "orange" })).toEqual({
      brandColour: "Enter a colour like #C2410C, or pick one above.",
    });
    expect(problemsWith(demo)).toEqual({});
  });

  it("are saved and read back whole", () => {
    saveBusinessDetails(db, demo, TODAY);
    expect(businessDetails(db)).toEqual(demo);
  });

  it("keep each version with the date it took effect", () => {
    saveBusinessDetails(db, demo, TODAY);
    saveBusinessDetails(
      db,
      { ...demo, phones: [untagged("+263 71 000 0000")] },
      "2027-01-15",
    );
    expect(businessDetails(db, "2026-12-31")?.phones).toEqual([
      { number: "+263 77 123 4567", tag: "Business" },
    ]);
    expect(businessDetails(db, "2027-01-15")?.phones).toEqual([
      untagged("+263 71 000 0000"),
    ]);
    expect(businessDetails(db)?.phones).toEqual([untagged("+263 71 000 0000")]);
  });

  it("are refused when a problem remains", () => {
    expect(() => saveBusinessDetails(db, emptyBusiness(), TODAY)).toThrow(
      InputError,
    );
    expect(businessDetails(db)).toBeNull();
  });

  it("point to the logo file they use", () => {
    const logo = saveFile(db, {
      kind: "logo",
      path: "files/logo.png",
      checksum: "ab12",
      size: 2048,
    });
    saveBusinessDetails(db, { ...demo, logoFileId: logo }, TODAY);
    expect(businessDetails(db)?.logoFileId).toBe(logo);
    expect(() =>
      saveBusinessDetails(
        db,
        { ...demo, logoFileId: "0190a1b2-0000-7000-8000-000000000000" },
        TODAY,
      ),
    ).toThrow();
  });

  it("keep any number of phone numbers, each with its tag", () => {
    const phones = [
      { number: "024 270 1234", tag: "Business" },
      untagged("077 123 4567"),
      { number: "071 000 0000", tag: "Direct line" },
    ];
    saveBusinessDetails(
      db,
      { ...demo, phones: [...phones, untagged(" ")] },
      TODAY,
    );
    expect(businessDetails(db)?.phones).toEqual(phones);
  });

  it("keep the same Address as a Customer: saved and read back whole, and printed on one line as before", () => {
    expect(emptyBusiness().address).toEqual({
      ...noAddress,
      country: "Zimbabwe",
    });
    saveBusinessDetails(
      db,
      {
        ...demo,
        address: { ...demo.address, building: "Unit 4 Eastgate", country: "" },
      },
      TODAY,
    );
    const address = businessDetails(db)!.address;
    expect(address).toEqual({
      lines: "12 Example Road",
      building: "Unit 4 Eastgate",
      suburb: "Avondale",
      city: "Harare",
      province: "Harare",
      country: "Zimbabwe",
    });
    expect(addressLine(address, address.country)).toBe(
      "Unit 4 Eastgate, 12 Example Road, Avondale, Harare",
    );
  });

  it("say how many days Quotations are valid for: 30 until changed, from 1 to 365", () => {
    expect(quotationValidDays(db)).toBe(30);
    saveBusinessDetails(db, demo, TODAY);
    expect(businessDetails(db)?.quotationValidDays).toBe(30);
    saveBusinessDetails(db, { ...demo, quotationValidDays: 14 }, TODAY);
    expect(quotationValidDays(db)).toBe(14);
    expect(problemsWith({ ...demo, quotationValidDays: 0 })).toEqual({
      quotationValidDays: "Enter a number of days from 1 to 365.",
    });
    expect(problemsWith({ ...demo, quotationValidDays: 1.5 })).toEqual({
      quotationValidDays: "Enter a number of days from 1 to 365.",
    });
    expect(() =>
      saveBusinessDetails(db, { ...demo, quotationValidDays: 366 }, TODAY),
    ).toThrow(InputError);
  });

  it("say how many days after issue an Invoice is due: 7 until changed, from 0 to 365", () => {
    expect(paymentDueDays(db)).toBe(7);
    saveBusinessDetails(db, demo, TODAY);
    expect(businessDetails(db)?.paymentDueDays).toBe(7);
    saveBusinessDetails(db, { ...demo, paymentDueDays: 30 }, TODAY);
    expect(paymentDueDays(db)).toBe(30);
    saveBusinessDetails(db, { ...demo, paymentDueDays: 0 }, TODAY);
    expect(paymentDueDays(db)).toBe(0);
    for (const bad of [-1, 2.5, 366, NaN])
      expect(problemsWith({ ...demo, paymentDueDays: bad })).toEqual({
        paymentDueDays: "Enter a number of days from 0 to 365.",
      });
  });

  it("give Business details saved before payment terms 7 days when they upgrade", () => {
    const platform = nodePlatform();
    const open = (upTo: number) => {
      const o = openDatabase({
        platform,
        appVersion: "1.0.0",
        clock: () => Date.UTC(2026, 10, 27, 12),
        random,
        steps: steps.slice(0, upTo),
      });
      if (!o.ok) throw new Error(o.problem);
      return o.db;
    };
    const old = open(steps.findIndex((s) => s.to === 20));
    old.insert("business_details", {
      effective_from: TODAY,
      name: "Demo Building Services",
      brand_colour: "#1F6FEB",
      font: "Inter",
      time_zone: "Africa/Harare",
    });
    old.close();
    const upgraded = open(steps.length);
    expect(
      upgraded.all("SELECT payment_due_days FROM business_details"),
    ).toEqual([{ payment_due_days: 7 }]);
    expect(paymentDueDays(upgraded)).toBe(7);
    upgraded.close();
  });
});

describe("Start date", () => {
  beforeEach(() => startNew(db, TODAY));

  it("is today unless the User picks an earlier day", () => {
    expect(startDate(db)).toBe(TODAY);
    setStartDate(db, "2026-11-01", TODAY);
    expect(startDate(db)).toBe("2026-11-01");
  });

  it("cannot be later than today", () => {
    expect(() => setStartDate(db, "2026-11-28", TODAY)).toThrow(InputError);
  });
});

describe("Accounting period", () => {
  beforeEach(() => startNew(db, TODAY));

  it("is monthly from January unless chosen otherwise", () => {
    expect(periodSetting(db, TODAY)).toEqual({ every: 1, yearStarts: 1 });
  });

  it("chosen during setup applies from the Start date", () => {
    expect(choosePeriod(db, { every: 3, yearStarts: 3 }, TODAY)).toBe(TODAY);
    expect(periodSetting(db, TODAY)).toEqual({ every: 3, yearStarts: 3 });
  });

  it("changed after setup applies from the next period, and past periods keep theirs", () => {
    saveBusinessDetails(db, demo, TODAY);
    finishSetup(db);
    expect(choosePeriod(db, { every: 12, yearStarts: 7 }, "2026-12-10")).toBe(
      "2027-01-01",
    );
    expect(periodSetting(db, "2026-12-31")).toEqual({
      every: 1,
      yearStarts: 1,
    });
    expect(periodSetting(db, "2027-01-01")).toEqual({
      every: 12,
      yearStarts: 7,
    });
  });

  it("changed twice in one period keeps only the latest choice for the next", () => {
    saveBusinessDetails(db, demo, TODAY);
    finishSetup(db);
    choosePeriod(db, { every: 12, yearStarts: 7 }, "2026-12-10");
    choosePeriod(db, { every: 3, yearStarts: 1 }, "2026-12-20");
    expect(periodSetting(db, "2027-01-01")).toEqual({
      every: 3,
      yearStarts: 1,
    });
  });
});

describe("setup flags", () => {
  const flags: FlagName[] = [
    "appLock",
    "appLockAsked",
    "businessSetUp",
    "setupCardHidden",
    "openingQuestionAsked",
  ];

  it("each flag is off until set, is kept apart from the others, and reads what an existing install stored", () => {
    expect(flags.map((f) => flag(db, f))).toEqual([
      false,
      false,
      false,
      false,
      false,
    ]);
    startNew(db, TODAY);
    expect(flags.map((f) => flag(db, f))).toEqual([
      false,
      false,
      false,
      false,
      false,
    ]);
    for (const f of flags) {
      setFlag(db, f, true);
      expect(flags.filter((g) => flag(db, g))).toEqual([f]);
      setFlag(db, f, false);
      expect(flag(db, f)).toBe(false);
    }
    const id = String(db.get("SELECT id FROM setup")!.id);
    db.update("setup", id, {
      app_lock: 1,
      app_lock_asked: 1,
      business_set_up: 1,
      card_hidden: 1,
      opening_question_asked: 1,
    });
    expect(flags.map((f) => flag(db, f))).toEqual([
      true,
      true,
      true,
      true,
      true,
    ]);
  });
});
