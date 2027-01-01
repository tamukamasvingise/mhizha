import { beforeEach, describe, expect, it } from "vitest";
import { openDatabase, type Db } from "../db";
import { nodePlatform } from "../db/node";
import {
  addressLine,
  noAddress,
  people,
  type NewCustomer,
  type People,
} from ".";
import { InputError } from "../core";
import { untagged } from "./phones";

let n = 0;
const bytes = (k: number) => {
  let c = ++n;
  const b = new Uint8Array(k);
  for (let i = k - 1; i >= 0; i--) {
    b[i] = c % 256;
    c = Math.floor(c / 256);
  }
  return b;
};

let db: Db;
let today = "2026-11-27";
let p: People;

beforeEach(() => {
  const opened = openDatabase({
    platform: nodePlatform(),
    appVersion: "1.0.0",
    random: bytes,
  });
  if (!opened.ok) throw new Error("open failed");
  db = opened.db;
  today = "2026-11-27";
  p = people(db, () => today);
});

const harare = {
  lines: "4 Acacia Close",
  building: "",
  suburb: "Borrowdale",
  city: "Harare",
  province: "Harare",
  country: "Zimbabwe",
};

const tendai = (more: Partial<NewCustomer> = {}): NewCustomer => ({
  kind: "person",
  name: "Tendai Moyo",
  phones: [untagged("077 123 4567")],
  whatsapp: "",
  email: "",
  address: harare,
  taxNumber: "",
  firstSiteName: "",
  note: "",
  ...more,
});

describe("Customers", () => {
  it("adds a Customer with a first Site at the Customer address", () => {
    const id = p.addCustomer(tendai());
    expect(p.customer(id)).toMatchObject({
      id,
      kind: "person",
      name: "Tendai Moyo",
      phones: [untagged("077 123 4567")],
      archived: false,
    });
    const sites = p.sites(id);
    expect(sites).toHaveLength(1);
    expect(sites[0]).toMatchObject({
      name: "Main site",
      address: harare,
      contactName: "",
      archived: false,
    });
  });
});

describe("addresses", () => {
  it("keep the Building or complex of a Customer and of a Site", () => {
    const id = p.addCustomer(
      tendai({ address: { ...harare, building: "Unit 4 Eastgate" } }),
    );
    expect(p.customer(id).address.building).toBe("Unit 4 Eastgate");
    const s = p.addSite(id, {
      ...cottages,
      address: { ...cottages.address, building: "Block B" },
    });
    expect(p.site(s).address.building).toBe("Block B");
  });

  it("take Zimbabwe as the Country when none is given", () => {
    const id = p.addCustomer(tendai({ address: { ...harare, country: "" } }));
    expect(p.customer(id).address.country).toBe("Zimbabwe");
    const s = p.addSite(id, {
      ...cottages,
      address: { ...cottages.address, country: "" },
    });
    expect(p.site(s).address.country).toBe("Zimbabwe");
    expect(
      p.customer(p.addCustomer(tendai({ address: noAddress }))).address.country,
    ).toBe("");
  });

  it("shows on one line, leaving out the parts not given, the Province, and the Country when it is Zimbabwe", () => {
    expect(addressLine(harare)).toBe("4 Acacia Close, Borrowdale, Harare");
    expect(addressLine({ ...harare, building: "Unit 4 Eastgate" })).toBe(
      "Unit 4 Eastgate, 4 Acacia Close, Borrowdale, Harare",
    );
    expect(addressLine({ ...harare, country: "Zambia" })).toBe(
      "4 Acacia Close, Borrowdale, Harare, Zambia",
    );
    expect(addressLine({ ...harare, country: " zimbabwe " })).toBe(
      "4 Acacia Close, Borrowdale, Harare",
    );
    expect(addressLine({ ...harare, country: "ZW" })).toBe(
      "4 Acacia Close, Borrowdale, Harare",
    );
    expect(
      addressLine({ ...harare, country: "South Africa" }, "south africa"),
    ).toBe("4 Acacia Close, Borrowdale, Harare");
    expect(addressLine({ ...noAddress, city: "Ruwa" })).toBe("Ruwa");
    expect(addressLine(noAddress)).toBe("");
  });
});

describe("Suburbs typed before", () => {
  it("are kept as Suburb and Town pairs from Customers and Sites, once each", () => {
    const c = p.addCustomer(
      tendai({ address: { ...noAddress, suburb: "Kamfinsa", city: "Harare" } }),
    );
    p.addSite(c, cottages);
    p.addCustomer(
      tendai({
        name: "Rudo",
        address: { ...noAddress, suburb: "kamfinsa ", city: "Harare" },
      }),
    );
    p.addCustomer(
      tendai({
        name: "Farai",
        address: { ...noAddress, lines: "12 Hood Road" },
      }),
    );
    expect(p.places()).toEqual([
      { suburb: "Damofalls", city: "Ruwa", province: "", country: "Zimbabwe" },
      { suburb: "Kamfinsa", city: "Harare", province: "", country: "Zimbabwe" },
    ]);
  });
});

describe("Customer details the User must fix", () => {
  const problems = (fn: () => unknown) => {
    try {
      fn();
    } catch (e) {
      if (e instanceof InputError) return e.problems;
      throw e;
    }
    throw new Error("expected an InputError");
  };

  it("needs a name, digits in phone numbers and an email address that looks like one", () => {
    expect(
      problems(() =>
        p.addCustomer(
          tendai({
            name: "  ",
            phones: [untagged("077 123 4567"), untagged("call me")],
            email: "tendai",
            whatsapp: "x",
          }),
        ),
      ),
    ).toEqual({
      name: "Enter the Customer's name.",
      "phones.1":
        "Enter a phone number using digits, for example 077 123 4567.",
      whatsapp: "Enter a phone number using digits, for example 077 123 4567.",
      email: "Enter an email address like name@example.com, or leave it empty.",
    });
    expect(db.get("SELECT count(*) AS n FROM customer")).toEqual({ n: 0 });
  });

  it("saves a Customer with no phone, when added or changed", () => {
    const id = p.addCustomer(tendai({ phones: [untagged("  ")] }));
    expect(p.customer(id).phones).toEqual([]);
    p.updateCustomer(id, { ...p.customer(id), phones: [] });
    expect(p.customer(id).phones).toEqual([]);
  });

  it("refuses a number too short or too long for the Customer's country", () => {
    expect(
      problems(() =>
        p.addCustomer(
          tendai({ phones: [untagged("07712")], whatsapp: "077 123 4567 89" }),
        ),
      ),
    ).toEqual({
      "phones.0":
        "This number is too short for Zimbabwe. Check it, for example 077 123 4567.",
      whatsapp:
        "This number is too long for Zimbabwe. Check it, for example 077 123 4567.",
    });
    const joburg = {
      ...harare,
      suburb: "Sandton",
      city: "Johannesburg",
      province: "Gauteng",
      country: "South Africa",
    };
    expect(
      problems(() =>
        p.addCustomer(
          tendai({ address: joburg, phones: [untagged("082 123 456")] }),
        ),
      ),
    ).toEqual({
      "phones.0":
        "This number is too short for South Africa. Check it, for example 077 123 4567.",
    });
    expect(
      p.addCustomer(
        tendai({ address: joburg, phones: [untagged("082 123 4567")] }),
      ),
    ).toBeTruthy();
  });

  it("drops empty phone entries and trims what was typed", () => {
    const phones = [
      untagged(""),
      { number: " 077 123 4567 ", tag: " Mobile " },
      untagged(""),
    ];
    const id = p.addCustomer(
      tendai({ name: " Tendai Moyo ", phones, email: " t@example.com " }),
    );
    expect(p.customer(id)).toMatchObject({
      name: "Tendai Moyo",
      phones: [{ number: "077 123 4567", tag: "Mobile" }],
      email: "t@example.com",
    });
  });

  it("keeps every number with its tag, in the order given", () => {
    const phones = [
      { number: "024 270 1234", tag: "Business" },
      untagged("077 123 4567"),
      { number: "071 000 0000", tag: "Gate office" },
    ];
    const id = p.addCustomer(tendai({ phones }));
    expect(p.customer(id).phones).toEqual(phones);
  });
});

describe("changing and finding Customers", () => {
  it("changes a Customer and keeps its Sites", () => {
    const id = p.addCustomer(tendai());
    p.updateCustomer(id, {
      ...p.customer(id),
      kind: "organisation",
      name: "Moyo Holdings",
      taxNumber: "2000123456",
    });
    expect(p.customer(id)).toMatchObject({
      kind: "organisation",
      name: "Moyo Holdings",
      taxNumber: "2000123456",
    });
    expect(p.sites(id)).toHaveLength(1);
  });

  it("lists Customers by name, finds them by part of a name or phone, and leaves out archived ones", () => {
    const t = p.addCustomer(tendai());
    const h = p.addCustomer(
      tendai({
        kind: "organisation",
        name: "Harare Gardens Lodge",
        phones: [untagged("024 270 0000")],
      }),
    );
    const c = p.addCustomer(
      tendai({ name: "chipo Ndlovu", phones: [untagged("071 555 0101")] }),
    );
    expect(p.customers().map((x) => x.id)).toEqual([c, h, t]);
    expect(p.customers({ search: "GARDEN" }).map((x) => x.id)).toEqual([h]);
    expect(p.customers({ search: "0242700" }).map((x) => x.id)).toEqual([h]);
    for (const search of ["0771 234 567", "+263771234567", "771234567"])
      expect(p.customers({ search }).map((x) => x.id)).toEqual([t]);
    p.archiveCustomer(h);
    expect(p.customers().map((x) => x.id)).toEqual([c, t]);
    expect(p.customers({ archived: true }).map((x) => x.id)).toEqual([h]);
    expect(p.customer(h).archived).toBe(true);
    p.unarchiveCustomer(h);
    expect(p.customers().map((x) => x.id)).toEqual([c, h, t]);
  });

  it("gives the Customers tab what it shows from one search: the matches and how many are current or archived", () => {
    const t = p.addCustomer(tendai());
    const h = p.addCustomer(
      tendai({
        name: "Harare Gardens Lodge",
        phones: [untagged("024 270 0000")],
      }),
    );
    p.archiveCustomer(h);
    expect(p.findCustomers({ search: "" })).toMatchObject({
      found: [{ id: t }],
      current: 1,
      archived: 1,
    });
    expect(p.findCustomers({ search: "lodge" })).toMatchObject({
      found: [],
      current: 1,
      archived: 1,
    });
    expect(
      p.findCustomers({ search: "024 270", archived: true }),
    ).toMatchObject({ found: [{ id: h }], current: 1, archived: 1 });
  });

  it("finds the Customers a new one may repeat, by the same name or the same phone", () => {
    const t = p.addCustomer(tendai());
    const h = p.addCustomer(
      tendai({
        name: "Harare Gardens Lodge",
        phones: [untagged("024 270 0000")],
        whatsapp: "0712 345 678",
      }),
    );
    expect(
      p.likelySame(tendai({ name: " tendai  MOYO ", phones: [] })),
    ).toEqual([{ id: t, name: "Tendai Moyo" }]);
    expect(
      p.likelySame(
        tendai({ name: "T Moyo", phones: [untagged("+263 77 123 4567")] }),
      ),
    ).toEqual([{ id: t, name: "Tendai Moyo" }]);
    expect(
      p.likelySame(
        tendai({ name: "Lodge", phones: [untagged("+263712345678")] }),
      ),
    ).toEqual([{ id: h, name: "Harare Gardens Lodge" }]);
    expect(
      p.likelySame(
        tendai({ name: "Chipo", phones: [untagged("071 555 0101")] }),
      ),
    ).toEqual([]);
    expect(p.likelySame({ ...p.customer(t) }, t)).toEqual([]);
  });

  it("the list shows each Customer's first Site and whether a follow-up is due", () => {
    const t = p.addCustomer(tendai({ firstSiteName: "House" }));
    p.setFollowUp(t, "2026-11-27");
    const [row] = p.customers();
    expect(row).toMatchObject({ id: t, firstSite: "House", followUpDue: true });
  });
});

const cottages = {
  name: "Staff cottages",
  address: {
    ...noAddress,
    lines: "Plot 22",
    suburb: "Damofalls",
    city: "Ruwa",
    country: "Zimbabwe",
  },
  contactName: "Mr Banda",
  contactPhone: "078 555 1212",
};

describe("Sites", () => {
  it("adds and changes a Site with its own address and contact person", () => {
    const c = p.addCustomer(tendai());
    const s = p.addSite(c, cottages);
    expect(p.site(s)).toMatchObject({
      customerId: c,
      ...cottages,
      archived: false,
    });
    p.updateSite(s, { ...cottages, contactName: "" });
    expect(p.site(s).contactName).toBe("");
    expect(p.sites(c).map((x) => x.name)).toEqual([
      "Main site",
      "Staff cottages",
    ]);
  });

  it("needs a name and a phone number made of digits", () => {
    const c = p.addCustomer(tendai());
    expect(() =>
      p.addSite(c, { ...cottages, name: " ", contactPhone: "none" }),
    ).toThrow(InputError);
  });

  it("needs a Suburb and a Town or city", () => {
    const c = p.addCustomer(tendai());
    try {
      p.addSite(c, {
        ...cottages,
        address: { ...cottages.address, suburb: " ", city: "" },
      });
      expect.unreachable();
    } catch (e) {
      expect((e as InputError).problems).toEqual({
        "address.suburb": "Enter the Suburb.",
        "address.city": "Enter the Town or city.",
      });
    }
  });

  it("archives a Site but never the last one a Customer has", () => {
    const c = p.addCustomer(tendai());
    const s = p.addSite(c, cottages);
    p.archiveSite(s);
    expect(p.sites(c).map((x) => x.name)).toEqual(["Main site"]);
    expect(p.sites(c, { archived: true }).map((x) => x.name)).toEqual([
      "Main site",
      "Staff cottages",
    ]);
    expect(() => p.archiveSite(p.sites(c)[0]!.id)).toThrow(
      "A Customer needs at least one Site. Add another Site before archiving this one.",
    );
    p.unarchiveSite(s);
    expect(p.sites(c)).toHaveLength(2);
  });
});

describe("Jobs", () => {
  const setUp = () => {
    const c = p.addCustomer(tendai());
    const site = p.sites(c)[0]!.id;
    return {
      c,
      site,
      job: p.addJob(c, { title: "Kitchen rewiring", siteId: site }),
    };
  };

  it("a new Job is Open, at one Site of its Customer", () => {
    const { c, site, job } = setUp();
    expect(p.job(job)).toMatchObject({
      id: job,
      customerId: c,
      siteId: site,
      title: "Kitchen rewiring",
      status: "open",
      finishedOn: "",
      archived: false,
    });
    expect(p.jobs(c).map((j) => j.id)).toEqual([job]);
  });

  it("refuses a Job without a title, or at a Site of another Customer", () => {
    const { c } = setUp();
    const other = p.addCustomer(tendai({ name: "Chipo" }));
    expect(() => p.addJob(c, { title: "", siteId: p.sites(c)[0]!.id })).toThrow(
      InputError,
    );
    expect(() =>
      p.addJob(c, { title: "Sockets", siteId: p.sites(other)[0]!.id }),
    ).toThrow();
  });

  it("marking Done records the date work finished: today, or earlier, never later", () => {
    const { job } = setUp();
    expect(() => p.markDone(job, "2026-11-28")).toThrow(
      "The date work finished cannot be later than today.",
    );
    expect(() => p.markDone(job, "2026-02-30")).toThrow(InputError);
    p.markDone(job, "2026-11-20");
    expect(p.job(job)).toMatchObject({
      status: "done",
      finishedOn: "2026-11-20",
    });
  });

  it("a Done or Dropped Job can be opened again, and only an Open Job can be marked Done or Dropped", () => {
    const { job } = setUp();
    p.markDropped(job);
    expect(p.job(job).status).toBe("dropped");
    expect(() => p.markDone(job, today)).toThrow("Open this Job again first.");
    p.reopen(job);
    expect(p.job(job)).toMatchObject({ status: "open", finishedOn: "" });
    p.markDone(job, today);
    expect(() => p.markDropped(job)).toThrow("Open this Job again first.");
    expect(() =>
      p.reopen(
        p.addJob(p.job(job).customerId, {
          title: "x",
          siteId: p.job(job).siteId,
        }),
      ),
    ).toThrow("This Job is already open.");
    expect(
      db
        .all("SELECT event FROM job_event WHERE job_id = ? ORDER BY rowid", [
          job,
        ])
        .map((r) => r.event),
    ).toEqual(["opened", "dropped", "reopened", "done"]);
  });

  it("archives a Job, which hides it but keeps it", () => {
    const { c, job } = setUp();
    p.archiveJob(job);
    expect(p.jobs(c)).toEqual([]);
    expect(p.jobs(c, { archived: true }).map((j) => j.id)).toEqual([job]);
    p.unarchiveJob(job);
    expect(p.jobs(c)).toHaveLength(1);
  });

  it("a Job cannot be put at an archived Site", () => {
    const { c } = setUp();
    const s = p.addSite(c, cottages);
    p.archiveSite(s);
    expect(() => p.addJob(c, { title: "Sockets", siteId: s })).toThrow(
      InputError,
    );
    const job = p.jobs(c)[0]!.id;
    expect(() =>
      p.updateJob(job, { title: "Kitchen rewiring", siteId: s }),
    ).toThrow("This Site is archived. Pick another Site.");
  });
});

describe("notes and follow-ups", () => {
  it("keeps dated notes, newest first, and a first note given with a new Customer", () => {
    const c = p.addCustomer(tendai({ note: "Prefers WhatsApp." }));
    today = "2026-11-28";
    const n = p.addNote(c, "Gate code from the guard.");
    expect(p.notes(c).map((x) => [x.date, x.text])).toEqual([
      ["2026-11-28", "Gate code from the guard."],
      ["2026-11-27", "Prefers WhatsApp."],
    ]);
    p.updateNote(n, "Gate code 1234.");
    expect(p.notes(c)[0]!.text).toBe("Gate code 1234.");
    expect(() => p.addNote(c, "  ")).toThrow(InputError);
  });

  it("one open follow-up date per Customer, changed or marked done", () => {
    const c = p.addCustomer(tendai());
    expect(p.followUp(c)).toBeNull();
    expect(() => p.setFollowUp(c, "2026-11-26")).toThrow(
      "Pick today or a later day.",
    );
    p.setFollowUp(c, "2026-12-01");
    p.setFollowUp(c, "2026-12-03");
    expect(p.followUp(c)).toEqual({
      id: expect.any(String),
      dueDate: "2026-12-03",
    });
    p.followUpDone(c);
    expect(p.followUp(c)).toBeNull();
    expect(db.get("SELECT count(*) AS n FROM follow_up")).toEqual({ n: 1 });
  });
});

describe("nothing is deleted", () => {
  it("the records refuse to delete a Customer, Site, Job, note or follow-up: they are archived instead", () => {
    const c = p.addCustomer(tendai({ note: "Prefers WhatsApp." }));
    const site = p.sites(c)[0]!.id;
    const job = p.addJob(c, { title: "Kitchen rewiring", siteId: site });
    p.setFollowUp(c, "2026-12-01");
    for (const table of [
      "job_event",
      "job",
      "site",
      "customer_note",
      "follow_up",
      "customer",
    ]) {
      expect(() => db.run(`DELETE FROM ${table}`), table).toThrow(
        "never deleted",
      );
    }
    expect(p.job(job).status).toBe("open");
  });
});

describe("removing personal details", () => {
  it("blanks a Customer's phones, email, WhatsApp and address, and keeps the name", () => {
    const c = p.addCustomer(
      tendai({
        phones: [untagged("077 123 4567"), untagged("071 222 3333")],
        whatsapp: "077 123 4567",
        email: "tendai@example.com",
        taxNumber: "100200300",
      }),
    );
    p.removePersonalDetails(c);
    expect(p.customer(c)).toMatchObject({
      name: "Tendai Moyo",
      kind: "person",
      phones: [],
      whatsapp: "",
      email: "",
      address: noAddress,
      archived: false,
    });
    expect(p.customers({ search: "0771234567" })).toEqual([]);
  });

  it("blanks each of the Customer's Sites' address and contact phone, and keeps the tax number", () => {
    const c = p.addCustomer(tendai({ taxNumber: "100200300" }));
    const home = p.sites(c)[0]!.id;
    p.updateSite(home, {
      name: "Home",
      address: harare,
      contactName: "",
      contactPhone: "",
    });
    p.addSite(c, {
      name: "Shop",
      address: { ...harare, lines: "4 Speke Avenue" },
      contactName: "Rudo",
      contactPhone: "077 555 1234",
    });
    p.removePersonalDetails(c);
    expect(p.sites(c).map((s) => [s.name, s.address, s.contactPhone])).toEqual([
      ["Home", noAddress, ""],
      ["Shop", noAddress, ""],
    ]);
    expect(p.customer(c).taxNumber).toBe("100200300");
  });
});
