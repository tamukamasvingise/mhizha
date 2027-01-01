import { describe, expect, it } from "vitest";
import { numbers } from "../numbers";
import { freshDb } from "../testing";
import { emptyBusiness, startNew } from "./store";
import {
  numberTexts,
  saveStartingNumbers,
  startFrom,
  startTexts,
  validityFrom,
} from "./setupForm";

// The setup forms' rules for what the User types: the days a Quotation is
// valid for, the first Document numbers and the Start date.

describe("The days a Quotation is valid for, and the days until an Invoice is due", () => {
  it("reads whole days into the Business details", () => {
    expect(
      validityFrom(
        { validDays: " 30 ", dueDays: " 14 " },
        { ...emptyBusiness(), name: "Demo" },
      ),
    ).toEqual({
      ok: true,
      value: {
        ...emptyBusiness(),
        name: "Demo",
        quotationValidDays: 30,
        paymentDueDays: 14,
      },
    });
    expect(
      validityFrom({ validDays: "30", dueDays: "0" }, emptyBusiness()),
    ).toMatchObject({ ok: true, value: { paymentDueDays: 0 } });
  });

  it("asks for whole days within the limit", () => {
    for (const text of ["", "0", "2.5", "ten", "-3"])
      expect(
        validityFrom({ validDays: text, dueDays: "7" }, emptyBusiness()),
      ).toEqual({
        ok: false,
        problems: {
          quotationValidDays: expect.stringMatching(
            /^Enter a number of days from 1 to \d+\.$/,
          ),
        },
      });
    for (const text of ["", "2.5", "ten", "-3", "400"])
      expect(
        validityFrom({ validDays: "30", dueDays: text }, emptyBusiness()),
      ).toEqual({
        ok: false,
        problems: { paymentDueDays: "Enter a number of days from 0 to 365." },
      });
  });
});

describe("The Start date typed as day, month and year", () => {
  it("opens as the saved date, without leading zeros", () => {
    expect(startTexts("2026-03-05")).toEqual({
      day: "5",
      month: "3",
      year: "2026",
    });
  });

  it("reads a real day", () => {
    expect(startFrom({ day: "1", month: "11", year: "2026" })).toEqual({
      ok: true,
      value: "2026-11-01",
    });
  });

  it("asks for a real day", () => {
    for (const parts of [
      { day: "31", month: "4", year: "2026" },
      { day: "", month: "1", year: "2026" },
      { day: "1", month: "1", year: "26" },
    ])
      expect(startFrom(parts)).toEqual({
        ok: false,
        problems: {
          start: "Enter a real day, such as 1 11 2026 for 1 November 2026.",
        },
      });
  });
});

describe("The first Document numbers", () => {
  const started = () => {
    const db = freshDb();
    startNew(db, "2026-09-01");
    return db;
  };

  it("open as each counter starts, and are saved as typed", () => {
    const db = started();
    expect(numberTexts(db)).toMatchObject({ QUO: "1", INV: "1" });
    expect(saveStartingNumbers(db, { ...numberTexts(db), INV: "46" })).toEqual(
      {},
    );
    expect(numbers(db).next("INV")).toBe(46);
    expect(numberTexts(db).INV).toBe("46");
  });

  it("say under each number what is wrong, and save the rest", () => {
    const db = started();
    expect(
      saveStartingNumbers(db, {
        ...numberTexts(db),
        QUO: "0",
        INV: "x",
        REC: "9",
      }),
    ).toEqual({
      QUO: "Enter a whole number from 1 to 999999.",
      INV: "Enter a whole number from 1 to 999999.",
    });
    expect(numbers(db).next("REC")).toBe(9);
  });

  it("leave a locked number alone", () => {
    const db = started();
    numbers(db).take("QUO");
    expect(saveStartingNumbers(db, { ...numberTexts(db), QUO: "50" })).toEqual(
      {},
    );
  });
});
