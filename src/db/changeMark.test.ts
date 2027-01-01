import { describe, expect, it } from "vitest";
import { freshDb } from "../testing";

// The change mark: screens keep what they read until it moves, so it must move
// with every save to the records and stay put while they are only read.

describe("the change mark", () => {
  it("stays put while the records are only read", () => {
    const db = freshDb();
    const mark = db.changeMark();
    db.all("SELECT * FROM price_list_item");
    db.get("SELECT count(*) AS n FROM customer");
    expect(db.changeMark()).toBe(mark);
  });

  it("moves on with an added record, a changed record and a plain save", () => {
    const db = freshDb();
    const start = db.changeMark();
    const id = db.insert("price_list_item", {
      name: "Labour",
      unit: "day",
      unit_price: 4500,
    });
    const added = db.changeMark();
    expect(added).not.toBe(start);
    db.update("price_list_item", id, { unit_price: 5000 });
    const changed = db.changeMark();
    expect(changed).not.toBe(added);
    db.run("UPDATE price_list_item SET unit = ? WHERE id = ?", ["hour", id]);
    expect(db.changeMark()).not.toBe(changed);
  });

  it("moves on when a save inside one unit is kept", () => {
    const db = freshDb();
    const start = db.changeMark();
    db.transaction(() =>
      db.insert("price_list_item", {
        name: "Labour",
        unit: "day",
        unit_price: 4500,
      }),
    );
    expect(db.changeMark()).not.toBe(start);
  });

  it("stays put when only the error log is written", () => {
    const db = freshDb();
    const mark = db.changeMark();
    db.logError("test", new Error("boom"));
    expect(db.changeMark()).toBe(mark);
  });
});
