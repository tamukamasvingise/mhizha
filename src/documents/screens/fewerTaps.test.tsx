// Fewer taps (ticket 17): a screen the User is already on starts the next one
// filled in. Driven through the real sub screens, as the shell draws them.
import { fireEvent, screen } from "@testing-library/react-native";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Db } from "../../db";
import { documents, type Documents } from "../../documents";
import { renderScreens } from "../../fakes/screens";
import { HomeTab } from "./Tabs";
import type { Sub } from "../../navigation";
import { noAddress, people, type People } from "../../people";
import type { Nav } from "../../people/screens/common";
import { SubScreen } from "../../people/screens/SubScreen";
import {
  emptyBusiness,
  saveBusinessDetails,
  startNew,
} from "../../setup/store";
import { freshDb, signedUser } from "../../testing";

vi.mock("expo-notifications", () => ({
  setNotificationHandler: () => {},
  AndroidImportance: { HIGH: 4 },
}));
vi.mock("expo-image-manipulator", () => ({}));
vi.mock("expo-local-authentication", () => ({}));
vi.mock("expo-secure-store", () => ({}));
vi.mock("expo-sqlite", () => ({}));
vi.mock("react-native-webview", () => ({ WebView: () => null }));

// 27 November 2026, 14:00 in Harare.
const NOW = Date.parse("2026-11-27T12:00:00Z");
let db: Db;
let d: Documents;
let p: People;
let tendai: string;

const draw = (sub: Sub, nav: Nav) => <SubScreen sub={sub} nav={nav} />;
const press = (name: string) =>
  fireEvent.press(screen.getByRole("button", { name }));
const job = (title: string) =>
  p.addJob(tendai, { title, siteId: p.sites(tendai)[0]!.id });
const draftOn = (sub: Sub) => d.draft((sub as { id: string }).id);

/** Issues a Document of `cents` for the Job. */
function issued(
  type: "QUO" | "INV",
  jobId: string,
  cents: number,
  dueDate?: string,
): string {
  const id = type === "QUO" ? d.newQuotation(tendai) : d.newInvoice(tendai);
  d.setJob(id, jobId);
  d.setLines(id, [
    {
      priceListItemId: null,
      description: "Labour",
      unit: "",
      quantity: 1_000,
      unitPrice: cents,
    },
  ]);
  if (dueDate) d.setDetails(id, { dueDate, orderNo: "" });
  d.issue(id);
  return id;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  db = freshDb();
  startNew(db, "2026-01-01");
  saveBusinessDetails(
    db,
    { ...emptyBusiness(), name: "Demo Building Services" },
    "2026-01-01",
  );
  signedUser(db, { name: "Farai Chikore" });
  p = people(db, () => "2026-11-27");
  tendai = p.addCustomer({
    kind: "person",
    name: "Tendai Moyo",
    phones: [{ number: "077 123 4567", tag: "" }],
    whatsapp: "",
    email: "",
    address: { ...noAddress, city: "Harare" },
    taxNumber: "",
    firstSiteName: "Home",
    note: "",
  });
  d = documents(db, Date.now);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("Record Payment on an Invoice", () => {
  it("opens on that Invoice, with what is left to pay filled in", async () => {
    const kitchen = job("Kitchen rewiring");
    issued("INV", kitchen, 10_000);
    const newer = issued("INV", kitchen, 5_000);
    await renderScreens(db, { screen: "document", id: newer }, draw);
    await press("Record Payment");
    expect(screen.getByLabelText("Amount received (US$)").props.value).toBe(
      "50.00",
    );
    expect(screen.getAllByRole("checkbox", { checked: true })).toHaveLength(1);
  });
});

describe("Record Payment on the one Invoice, from elsewhere", () => {
  /** The Payment form, on the one Invoice of US$50.00 and not the older one of US$100.00. */
  const expectOnlyThatInvoice = () => {
    expect(screen.getByLabelText("Amount received (US$)").props.value).toBe(
      "50.00",
    );
    expect(
      screen
        .getAllByRole("checkbox", { checked: true })
        .map((x) => x.props.accessibilityLabel),
    ).toEqual([expect.stringMatching(/^INV-0002,/)]);
  };
  /** Two open Invoices for the same Customer, with only the newer one due by now. */
  const older = (due: string) => {
    const kitchen = job("Kitchen rewiring");
    issued("INV", kitchen, 10_000, due);
    issued("INV", kitchen, 5_000, "2026-10-20");
  };

  it("Needs you on Home", async () => {
    vi.setSystemTime(Date.parse("2026-10-10T12:00:00Z"));
    older("2026-12-31");
    vi.setSystemTime(NOW);
    await renderScreens(db, { screen: "review" }, (sub, nav) =>
      sub.screen === "review" ? (
        <HomeTab
          nav={nav}
          top={null}
          onMoney={() => {}}
          onBackup={() => {}}
          onSetup={() => {}}
        />
      ) : (
        draw(sub, nav)
      ),
    );
    await fireEvent.press(screen.getByText("Record Payment"));
    expectOnlyThatInvoice();
  });

  it("the Review's Payment received", async () => {
    vi.setSystemTime(Date.parse("2026-10-10T12:00:00Z"));
    older("2026-12-31");
    vi.setSystemTime(NOW);
    await renderScreens(db, { screen: "review" }, draw);
    await fireEvent.press(screen.getByText("Payment received"));
    expectOnlyThatInvoice();
  });
});

describe("Make an Invoice", () => {
  it("from an accepted Quotation opens at the check step with its lines, the steps before it behind", async () => {
    const id = issued("QUO", job("Kitchen rewiring"), 10_000);
    d.accept(id, "2026-11-27");
    const { top } = await renderScreens(db, { screen: "document", id }, draw);
    await press("Make an Invoice");
    expect(top()).toMatchObject({ screen: "invoice-step", step: "check" });
    expect(screen.getByLabelText("Labour, 1 × US$100.00")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Issue INV-0001" })).toBeTruthy();
    await fireEvent.press(screen.getAllByRole("button", { name: "Back" })[0]!);
    expect(top()).toMatchObject({ screen: "invoice-step", step: "lines" });
  });

  it("on a Quotation not answered yet marks it accepted, then opens at the check step", async () => {
    const id = issued("QUO", job("Kitchen rewiring"), 10_000);
    const { top } = await renderScreens(db, { screen: "document", id }, draw);
    await press("Make an Invoice");
    await press("Mark Accepted and make the Invoice");
    expect(d.quotation(id).status).toBe("accepted");
    expect(top()).toMatchObject({ screen: "invoice-step", step: "check" });
  });
});

describe("New Quotation and New Invoice", () => {
  it("from a Customer with one open Job start at the lines, with the Customer and Job filled in", async () => {
    const kitchen = job("Kitchen rewiring");
    const { top } = await renderScreens(
      db,
      { screen: "customer", id: tendai },
      draw,
    );
    await press("New Quotation");
    expect(top()).toMatchObject({ screen: "invoice-step", step: "lines" });
    expect(draftOn(top())).toMatchObject({
      type: "QUO",
      customerId: tendai,
      jobId: kitchen,
    });
    // Back shows the Job chosen, so another one is a tap away.
    await fireEvent.press(screen.getAllByRole("button", { name: "Back" })[0]!);
    expect(
      screen.getByRole("button", {
        name: "Kitchen rewiring, Home, Open, chosen",
      }),
    ).toBeTruthy();
  });

  it("from a Customer with one open Job beside a Done one start at the lines of the open one", async () => {
    p.markDone(job("Geyser"), "2026-11-20");
    const kitchen = job("Kitchen rewiring");
    const { top } = await renderScreens(
      db,
      { screen: "customer", id: tendai },
      draw,
    );
    await press("New Invoice");
    expect(top()).toMatchObject({ screen: "invoice-step", step: "lines" });
    expect(draftOn(top())).toMatchObject({ jobId: kitchen });
  });

  it("from a Done Job start at its lines, not those of the open one", async () => {
    const geyser = job("Geyser");
    p.markDone(geyser, "2026-11-20");
    job("Kitchen rewiring");
    const { top } = await renderScreens(
      db,
      { screen: "job", id: geyser },
      draw,
    );
    await press("New Invoice");
    expect(top()).toMatchObject({ screen: "invoice-step", step: "lines" });
    expect(draftOn(top())).toMatchObject({ customerId: tendai, jobId: geyser });
    expect(screen.getByText("Tendai Moyo · Geyser")).toBeTruthy();
  });

  it("from a Customer with several open Jobs ask which one", async () => {
    job("Kitchen rewiring");
    job("Geyser");
    const { top } = await renderScreens(
      db,
      { screen: "customer", id: tendai },
      draw,
    );
    await press("New Invoice");
    expect(top()).toMatchObject({ screen: "invoice-step", step: "job" });
    expect(draftOn(top())).toMatchObject({
      type: "INV",
      customerId: tendai,
      jobId: null,
    });
  });

  it("from a Customer with no open Job ask what the work is", async () => {
    await renderScreens(db, { screen: "customer", id: tendai }, draw);
    await press("New Invoice");
    expect(screen.getByText("What is the work?")).toBeTruthy();
  });

  it.each([
    ["New Quotation", "QUO"],
    ["New Invoice", "INV"],
  ])(
    "%s from a Job starts at the lines, with that Job filled in",
    async (name, type) => {
      job("Kitchen rewiring");
      const geyser = job("Geyser");
      const { top } = await renderScreens(
        db,
        { screen: "job", id: geyser },
        draw,
      );
      await press(name);
      expect(top()).toMatchObject({ screen: "invoice-step", step: "lines" });
      expect(draftOn(top())).toMatchObject({
        type,
        customerId: tendai,
        jobId: geyser,
      });
    },
  );
});
