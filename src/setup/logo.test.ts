// 2P-4: a logo is kept at the largest size a PDF prints it, whether it is
// picked now or was kept large before.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Db } from "../db";
import { disk, File, Paths, wipePhone } from "../fakes/expoFiles";
import { freshDb } from "../testing";
import {
  keepPicture,
  LOGO_MAX_PX,
  shrinkLargeLogo,
  shrunkSize,
  type Pictures,
  type Size,
} from "./files";
import {
  businessDetails,
  emptyBusiness,
  fileRecord,
  saveBusinessDetails,
  saveFile,
  startNew,
} from "./store";

vi.mock("expo-file-system", () => import("../fakes/expoFiles"));
vi.mock("expo-crypto", () => import("../fakes/expoCrypto"));

/** A phone's picture tools over the fake disk: a picture's text is its size, "WxH". */
const pictures: Pictures = {
  size: async (uri) => {
    const [width, height] = new File(uri).textSync().split("x").map(Number);
    return { width: width!, height: height! };
  },
  shrink: async (uri, to: Size) => {
    const out = new File(Paths.cache, `shrunk-${new File(uri).name}`);
    out.write(`${to.width}x${to.height}`);
    return out.uri;
  },
};

const picture = (name: string, size: string) => {
  const f = new File(Paths.cache, name);
  f.write(size);
  return { uri: f.uri, png: name.endsWith(".png") };
};
const kept = (db: Db, id: string) =>
  new File(Paths.document, fileRecord(db, id)!.path).textSync();

let db: Db;
beforeEach(() => {
  wipePhone();
  db = freshDb();
  startNew(db, "2026-11-27");
});

describe("the PDF size of a logo", () => {
  it("brings the longest side down to the PDF size, keeping the shape", () => {
    expect(LOGO_MAX_PX).toBe(680);
    expect(shrunkSize({ width: 4_000, height: 2_000 })).toEqual({
      width: 680,
      height: 340,
    });
    expect(shrunkSize({ width: 1_000, height: 4_000 })).toEqual({
      width: 170,
      height: 680,
    });
  });

  it("leaves a logo already that small as it is", () => {
    expect(shrunkSize({ width: 680, height: 500 })).toBeNull();
    expect(shrunkSize({ width: 120, height: 45 })).toBeNull();
  });
});

describe("picking a logo", () => {
  it("stores a picked 4,000 px logo at the PDF size", async () => {
    const id = await keepPicture(
      db,
      "logo",
      picture("big.png", "4000x3000"),
      pictures,
    );
    expect(kept(db, id)).toBe("680x510");
    expect(fileRecord(db, id)).toMatchObject({ kind: "logo", size: 7 });
    expect(fileRecord(db, id)!.path).toMatch(/^files\/.+\.png$/);
  });

  it("stores a small logo as picked", async () => {
    const id = await keepPicture(
      db,
      "logo",
      picture("small.jpg", "300x100"),
      pictures,
    );
    expect(kept(db, id)).toBe("300x100");
    expect(fileRecord(db, id)!.path).toMatch(/\.jpg$/);
  });
});

describe("a logo kept large before", () => {
  const business = (logoFileId: string | null) =>
    saveBusinessDetails(
      db,
      {
        ...emptyBusiness(),
        name: "Demo Building Services",
        phones: [{ number: "077 000 0000", tag: "" }],
        logoFileId,
      },
      "2026-11-01",
    );
  const old = (size: string) => {
    new File(Paths.document, "files/old.png").write(size);
    return saveFile(db, {
      kind: "logo",
      path: "files/old.png",
      checksum: "ab12",
      size: size.length,
    });
  };

  it("is shrunk once: the Business gets a new logo file and the old one stays for what it was on", async () => {
    const before = old("4000x4000");
    business(before);
    expect(await shrinkLargeLogo(db, pictures, "2026-11-27")).toBe(true);
    const now = businessDetails(db)!.logoFileId!;
    expect(now).not.toBe(before);
    expect(kept(db, now)).toBe("680x680");
    expect(businessDetails(db, "2026-11-01")!.logoFileId).toBe(before);
    expect(disk.files.has("file:///document/files/old.png")).toBe(true);

    expect(await shrinkLargeLogo(db, pictures, "2026-11-27")).toBe(false);
  });

  it("leaves a small logo, or no logo, alone", async () => {
    business(old("600x200"));
    expect(await shrinkLargeLogo(db, pictures, "2026-11-27")).toBe(false);
    business(null);
    expect(await shrinkLargeLogo(db, pictures, "2026-11-27")).toBe(false);
  });
});
