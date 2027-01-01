// Sample databases of invented records (spec section 14). Each release saves
// one with `pnpm sample-db` into src/release/samples/, made by that release's
// code; every push upgrades each saved one to the current version and checks
// no record was lost and every check on open passes. Never client data.
// Tests and the release only; never imported by the app.
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { openDatabase, steps as appSteps, type Step } from "../db";
import { nodePlatform } from "../db/node";
import { recordBackupAnswer } from "../backup";
import { documents } from "../documents";
import { runChecks } from "../health/checks";
import { openingBalances } from "../opening";
import { payments } from "../payments";
import { noAddress, people, untagged } from "../people";
import { addPriceItem } from "../prices/priceList";
import { emptyBusiness, saveBusinessDetails, startNew } from "../setup/store";
import { countingBytes, signedUser } from "../testing";
import { fillLarge } from "../speed/largeRecords";
import { describeTimings, timeBusyScreens } from "../speed/timings";

export const SAMPLES_DIR = join(__dirname, "samples");

/** Where the sample of a released app version is saved. */
export function sampleFor(version: string): string {
  return join(SAMPLES_DIR, `mhizha-${version}.db`);
}

/** Every saved sample, oldest version first. */
export function savedSamples(): string[] {
  if (!existsSync(SAMPLES_DIR)) return [];
  const version = (f: string) =>
    f
      .replace(/^mhizha-|\.db$/g, "")
      .split(".")
      .map(Number);
  return readdirSync(SAMPLES_DIR)
    .filter((f) => /^mhizha-\d+\.\d+\.\d+\.db$/.test(f))
    .sort((a, b) => {
      const [x, y] = [version(a), version(b)];
      return x[0]! - y[0]! || x[1]! - y[1]! || x[2]! - y[2]!;
    })
    .map((f) => join(SAMPLES_DIR, f));
}

const at = (iso: string) => () => Date.parse(iso);
const person = (name: string, phone: string, site: string) => ({
  kind: "person" as const,
  name,
  phones: [untagged(phone)],
  whatsapp: phone,
  email: "",
  address: noAddress,
  taxNumber: "",
  firstSiteName: site,
  note: "",
});

/** Makes a new database at `file` holding invented records of most kinds. */
export function makeSample(file: string, appVersion: string): void {
  mkdirSync(dirname(file), { recursive: true });
  const clock = at("2026-11-20T09:00:00Z");
  const opened = openDatabase({
    platform: nodePlatform(dirname(file)),
    name: basename(file),
    appVersion,
    random: countingBytes,
    clock,
  });
  if (!opened.ok)
    throw new Error(`could not make the sample: ${opened.problem}`);
  const { db } = opened;
  try {
    startNew(db, "2026-09-01");
    saveBusinessDetails(
      db,
      { ...emptyBusiness(), name: "Sample Plumbing and Building" },
      "2026-09-01",
    );
    signedUser(db, { name: "Sample Owner", position: "Director" });
    addPriceItem(db, { name: "Labour", unit: "day", unitPrice: "45.00" });
    addPriceItem(db, {
      name: "Copper pipe 15 mm",
      unit: "m",
      unitPrice: "3.20",
    });

    const p = people(db, () => "2026-11-20");
    const tendai = p.addCustomer(
      person("Tendai Sample", "+263 77 000 0001", "House in Avondale"),
    );
    const rudo = p.addCustomer(
      person("Rudo Example", "+263 71 000 0002", "Shop in town"),
    );
    p.addNote(tendai, "Prefers WhatsApp.");
    const geyser = p.addJob(tendai, {
      title: "Replace the geyser",
      siteId: p.sites(tendai)[0]!.id,
    });
    const wiring = p.addJob(rudo, {
      title: "Rewire the shop",
      siteId: p.sites(rudo)[0]!.id,
    });

    const d = documents(db, clock);
    const pay = payments(db, clock);
    const q = d.newQuotation(tendai);
    d.setJob(q, geyser);
    d.setLines(q, [
      {
        priceListItemId: null,
        description: "Labour",
        unit: "day",
        quantity: 2000,
        unitPrice: 4500,
      },
      {
        priceListItemId: null,
        description: "150 litre geyser",
        unit: "",
        quantity: 1000,
        unitPrice: 32000,
      },
    ]);
    d.setDiscount(q, { kind: "amount", cents: 1000 });
    d.setTerms(q, {
      validUntil: null,
      depositAsked: 20000,
      leadTime: "1 week",
    });
    d.issue(q);
    d.accept(q, "2026-11-20");
    pay.record({
      customerId: tendai,
      amount: 20000,
      dateReceived: "2026-11-20",
      method: "cash",
      otherDescription: "",
      parts: [{ quotationId: q, amount: 20000 }],
      separate: false,
    });
    const inv = d.invoiceFrom(q);
    d.issue(inv);

    const inv2 = d.newInvoice(rudo);
    d.setJob(inv2, wiring);
    d.setLines(inv2, [
      {
        priceListItemId: null,
        description: "Labour",
        unit: "day",
        quantity: 3000,
        unitPrice: 4500,
      },
    ]);
    d.issue(inv2);
    pay.record({
      customerId: rudo,
      amount: 5000,
      dateReceived: "2026-11-20",
      method: "ecocash",
      otherDescription: "",
      parts: [{ invoiceId: inv2, amount: 5000 }],
      separate: false,
    });

    openingBalances(db, clock).add({
      customerId: rudo,
      kind: "owed",
      oldNumber: "0042",
      oldDate: "2026-08-15",
      amount: 12000,
      note: "",
      jobId: null,
    });
    recordBackupAnswer(db, true, clock());
  } finally {
    db.close();
  }
}

/**
 * Makes the large sample (ticket 08) at `file`, a new file, and returns the
 * times of the busy screens over it on this computer, as CI prints them.
 */
export function makeLargeSample(file: string): string[] {
  if (existsSync(file))
    throw new Error(
      `${file} is already there; the large sample is made in a new file`,
    );
  mkdirSync(dirname(file), { recursive: true });
  const time = { now: 0 };
  const opened = openDatabase({
    platform: nodePlatform(dirname(file)),
    name: basename(file),
    appVersion: "large-sample",
    random: countingBytes,
    clock: () => time.now,
  });
  if (!opened.ok)
    throw new Error(`could not make the large sample: ${opened.problem}`);
  try {
    fillLarge(opened.db, time);
    return describeTimings(
      timeBusyScreens(
        opened.db,
        () => time.now,
        () => performance.now(),
      ),
    );
  } finally {
    opened.db.close();
  }
}

export type UpgradeResult = {
  from: number;
  to: number;
  /** Records in the file before that are gone after, as "table id". */
  missing: string[];
  /** Checks on open that failed after the upgrade. */
  failedChecks: string[];
  /** How many records the file held before. */
  records: number;
};

function recordIds(file: string): Set<string> {
  const raw = new DatabaseSync(file, { readOnly: true });
  try {
    const tables = raw
      .prepare("SELECT name FROM sqlite_schema WHERE type = 'table'")
      .all()
      .map((r) => String(r.name));
    const ids = new Set<string>();
    for (const t of tables) {
      const columns = raw
        .prepare(`PRAGMA table_info("${t}")`)
        .all()
        .map((c) => c.name);
      if (!columns.includes("id")) continue;
      for (const r of raw.prepare(`SELECT id FROM "${t}"`).all())
        ids.add(`${t} ${String(r.id)}`);
    }
    return ids;
  } finally {
    raw.close();
  }
}

/** Opens the database at `file` with the given steps, upgrading it in place. */
export function upgradeSaved(
  file: string,
  steps: readonly Step[] = appSteps,
): UpgradeResult {
  const before = recordIds(file);
  const opened = openDatabase({
    platform: nodePlatform(dirname(file)),
    name: basename(file),
    steps,
    appVersion: "0.0.0-test",
    random: countingBytes,
    clock: at("2026-12-01T09:00:00Z"),
  });
  if (!opened.ok)
    throw new Error(
      `${file} did not open: ${opened.problem} (${opened.message})`,
    );
  const { db } = opened;
  try {
    const failedChecks = runChecks(db)
      .filter((c) => c.outcome === "failed")
      .map((c) => `${c.name}: ${c.problems.join("; ")}`);
    const from = opened.upgraded?.from ?? db.version;
    const to = db.version;
    db.close();
    const after = recordIds(file);
    return {
      from,
      to,
      missing: [...before].filter((id) => !after.has(id)),
      failedChecks,
      records: before.size,
    };
  } catch (e) {
    db.close();
    throw e;
  }
}
