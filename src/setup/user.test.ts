import { beforeEach, describe, expect, it } from "vitest";
import { InputError } from "../core";
import type { Db } from "../db";
import { untagged } from "../people/phones";
import { freshDb } from "../testing";
import { startWithUser } from "./quickStart";
import { emptyBusiness, saveBusinessDetails, saveFile } from "./store";
import {
  saveUser,
  setSignature,
  signer,
  theUser,
  userProblems,
  type UserDetails,
} from "./user";

let db: Db;
beforeEach(() => {
  db = freshDb(() => Date.UTC(2026, 11, 9, 12));
});

const tendai: UserDetails = {
  name: "Tendai Moyo",
  phones: [{ number: "077 123 4567", tag: "Mobile" }],
  position: "",
  signatureFileId: null,
};
const signature = () =>
  saveFile(db, {
    kind: "signature",
    path: "files/signature.svg",
    checksum: "ab12",
    size: 512,
  });

describe("the User", () => {
  it("is not there until their name and number are saved", () => {
    expect(theUser(db)).toBeNull();
  });

  it("is saved and read back whole: name, phone list, position and signature", () => {
    const sig = signature();
    const u = {
      name: "Tendai Moyo",
      phones: [
        { number: "077 123 4567", tag: "Mobile" },
        untagged("024 270 1234"),
      ],
      position: "Director",
      signatureFileId: sig,
    };
    saveUser(db, u);
    expect(theUser(db)).toEqual(u);
  });

  it("is one person per phone: saving again changes the same User", () => {
    saveUser(db, tendai);
    saveUser(db, {
      ...tendai,
      name: "Tendai M. Moyo",
      position: "Site manager",
    });
    expect(theUser(db)).toMatchObject({
      name: "Tendai M. Moyo",
      position: "Site manager",
    });
    expect(db.all("SELECT id FROM app_user")).toHaveLength(1);
  });

  it("trims what was typed and drops numbers left empty", () => {
    saveUser(db, {
      name: " Tendai Moyo ",
      phones: [untagged(""), { number: " 077 123 4567 ", tag: "" }],
      position: " Director ",
      signatureFileId: null,
    });
    expect(theUser(db)).toEqual({
      name: "Tendai Moyo",
      phones: [untagged("077 123 4567")],
      position: "Director",
      signatureFileId: null,
    });
  });

  it("needs a name and at least one phone number made of digits", () => {
    expect(userProblems({ ...tendai, name: " ", phones: [] })).toEqual({
      name: "Enter your name.",
      phones: "Enter your phone number.",
    });
    expect(
      userProblems({
        ...tendai,
        phones: [untagged("077 123 4567"), untagged("call me")],
      }),
    ).toEqual({
      "phones.1":
        "Enter a phone number using digits, for example 077 123 4567.",
    });
    expect(userProblems(tendai)).toEqual({});
    expect(() => saveUser(db, { ...tendai, name: "" })).toThrow(InputError);
    expect(theUser(db)).toBeNull();
  });

  it("holds the signature, drawn later or drawn again", () => {
    saveUser(db, tendai);
    const sig = signature();
    setSignature(db, sig);
    expect(theUser(db)?.signatureFileId).toBe(sig);
    setSignature(db, null);
    expect(theUser(db)?.signatureFileId).toBeNull();
  });

  it("cannot keep a signature before the name and number are saved", () => {
    expect(() => setSignature(db, signature())).toThrow(InputError);
  });
});

describe("the signature drawn at the first Issue", () => {
  it("signs as the User once drawn: name, position and signature", () => {
    saveUser(db, { ...tendai, position: "Director" });
    expect(signer(db)).toBeNull();
    const sig = signature();
    setSignature(db, sig);
    expect(signer(db)).toEqual({
      name: "Tendai Moyo",
      position: "Director",
      signatureFileId: sig,
    });
  });

  it("signs with the name given in the quick start, not the Business name", () => {
    startWithUser(
      db,
      { name: "Tendai Moyo", phones: [{ number: "077 123 4567", tag: "" }] },
      "2026-12-09",
    );
    saveBusinessDetails(
      db,
      { ...emptyBusiness(), name: "Demo Building Services", phones: [] },
      "2026-12-09",
    );
    const sig = signature();
    setSignature(db, sig);
    expect(signer(db)).toEqual({
      name: "Tendai Moyo",
      position: "",
      signatureFileId: sig,
    });
  });

  it("needs the User to have given their name first", () => {
    expect(() => setSignature(db, signature())).toThrow(InputError);
  });
});
