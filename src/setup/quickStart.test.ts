import { beforeEach, describe, expect, it } from "vitest";
import { InputError } from "../core";
import type { Db } from "../db";
import { untagged } from "../people/phones";
import { freshDb } from "../testing";
import { DEFAULT_PERIOD } from "./period";
import { finishQuickStart, quickStartSteps, startWithUser } from "./quickStart";
import {
  businessDetails,
  periodSetting,
  setupStatus,
  startDate,
  flag,
} from "./store";
import { formatNumber, numbers } from "../numbers";
import { theUser } from "./user";

const TODAY = "2026-12-09";
let db: Db;
beforeEach(() => {
  db = freshDb(() => Date.UTC(2026, 11, 9, 12));
});

const you = { name: "Tendai Moyo", phones: [untagged("077 123 4567")] };

describe("the quick start", () => {
  it("is Welcome, your name and number, Restore from backup, App lock, then Home", () => {
    expect(quickStartSteps(true)).toEqual([
      "welcome",
      "you",
      "restore",
      "lock",
    ]);
  });

  it("skips the App lock on a phone with no screen lock", () => {
    expect(quickStartSteps(false)).toEqual(["welcome", "you", "restore"]);
  });
});

describe("your name and number", () => {
  it("make the User", () => {
    startWithUser(db, you, TODAY);
    expect(theUser(db)).toEqual({
      name: "Tendai Moyo",
      phones: [untagged("077 123 4567")],
      position: "",
      signatureFileId: null,
    });
  });

  it("stand in for the Business, which is not yet set up", () => {
    startWithUser(
      db,
      {
        name: "Tendai Moyo",
        phones: [
          untagged("077 123 4567"),
          { number: "024 270 1234", tag: "Business" },
        ],
      },
      TODAY,
    );
    expect(businessDetails(db)).toMatchObject({
      name: "Tendai Moyo",
      phones: [
        untagged("077 123 4567"),
        { number: "024 270 1234", tag: "Business" },
      ],
    });
    expect(flag(db, "businessSetUp")).toBe(false);
  });

  it("are both needed: nothing is kept without them", () => {
    expect(() =>
      startWithUser(
        db,
        { name: " ", phones: [untagged("077 123 4567")] },
        TODAY,
      ),
    ).toThrow(InputError);
    expect(() =>
      startWithUser(db, { name: "Tendai Moyo", phones: [untagged("")] }, TODAY),
    ).toThrow(InputError);
    expect(theUser(db)).toBeNull();
    expect(businessDetails(db)).toBeNull();
    expect(setupStatus(db)).toBe("new");
  });

  it("can be changed by going back, and the Business follows", () => {
    startWithUser(db, you, TODAY);
    startWithUser(
      db,
      { name: "Tendai M. Moyo", phones: [untagged("078 999 0000")] },
      TODAY,
    );
    expect(theUser(db)).toMatchObject({
      name: "Tendai M. Moyo",
      phones: [untagged("078 999 0000")],
    });
    expect(businessDetails(db)).toMatchObject({
      name: "Tendai M. Moyo",
      phones: [untagged("078 999 0000")],
    });
  });

  it("start the records with silent defaults: Start date today, the usual Accounting period, every Document number from 1", () => {
    startWithUser(db, you, TODAY);
    expect(startDate(db)).toBe(TODAY);
    expect(periodSetting(db, TODAY)).toEqual(DEFAULT_PERIOD);
    expect(
      numbers(db)
        .counters()
        .map((c) => formatNumber(c.prefix, c.startingNumber)),
    ).toEqual(["QUO-0001", "INV-0001", "REC-0001", "REF-0001"]);
  });
});

describe("finishing the quick start", () => {
  it("lands on Home, locked with the phone's lock when chosen", () => {
    startWithUser(db, you, TODAY);
    expect(setupStatus(db)).toBe("started");
    finishQuickStart(db, true);
    expect(setupStatus(db)).toBe("done");
    expect([flag(db, "appLock"), flag(db, "appLockAsked")]).toEqual([
      true,
      true,
    ]);
  });

  it("leaves Mhizha unlocked on Not now", () => {
    startWithUser(db, you, TODAY);
    finishQuickStart(db, false);
    expect([flag(db, "appLock"), flag(db, "appLockAsked")]).toEqual([
      false,
      true,
    ]);
  });

  it("does not count the App lock as asked on a phone with no screen lock", () => {
    startWithUser(db, you, TODAY);
    finishQuickStart(db, null);
    expect(setupStatus(db)).toBe("done");
    expect([flag(db, "appLock"), flag(db, "appLockAsked")]).toEqual([
      false,
      false,
    ]);
  });

  it("keeps the Business standing in: it is set up later", () => {
    startWithUser(db, you, TODAY);
    finishQuickStart(db, null);
    expect(flag(db, "businessSetUp")).toBe(false);
  });
});
