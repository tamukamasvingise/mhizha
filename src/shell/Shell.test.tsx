// The app shell: the four tabs and what New offers on each (ticket 17).
import {
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react-native";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Db } from "../db";
import { resetPhone } from "../fakes/reactNative";
import { documents } from "../documents";
import { noAddress, people } from "../people";
import { emptyBusiness, saveBusinessDetails, startNew } from "../setup/store";
import { freshDb } from "../testing";
import { Records } from "./Records";
import { Shell } from "./Shell";

// The parts of the phone the shell reaches that no other screen test needs.
vi.mock("expo-notifications", () => ({
  setNotificationHandler: () => {},
  addNotificationResponseReceivedListener: () => ({ remove() {} }),
  getLastNotificationResponse: () => null,
  getAllScheduledNotificationsAsync: async () => [],
  getPermissionsAsync: async () => ({ granted: false, canAskAgain: true }),
  AndroidImportance: { HIGH: 4 },
  SchedulableTriggerInputTypes: { DATE: "date" },
}));
vi.mock("expo-image-manipulator", () => ({}));
vi.mock("expo-local-authentication", () => ({}));
vi.mock("expo-secure-store", () => ({}));
vi.mock("expo-sqlite", () => ({}));
vi.mock("react-native-webview", () => ({ WebView: () => null }));

let db: Db;

beforeEach(async () => {
  resetPhone();
  db = freshDb();
  startNew(db, "2026-01-01");
  saveBusinessDetails(
    db,
    { ...emptyBusiness(), name: "Demo Building Services" },
    "2026-01-01",
  );
  await render(
    <Records
      opened={{ ok: true, db, upgraded: null }}
      onReplaced={() => {}}
      checked={{ failed: false, results: [] }}
      generation={0}
    >
      <Shell />
    </Records>,
  );
});

const tab = (name: string) =>
  fireEvent.press(screen.getByRole("tab", { name }));

describe("the New button", () => {
  it("on Home opens the sheet with Quotation, Invoice, Payment and Customer", async () => {
    await fireEvent.press(
      screen.getByRole("button", {
        name: "New Quotation, Invoice, Payment or Customer",
      }),
    );
    expect(screen.getByText("Make something new")).toBeTruthy();
    for (const label of [
      /^Quotation, /,
      /^Invoice, /,
      /^Payment, /,
      /^Customer, /,
    ])
      expect(screen.getByRole("button", { name: label })).toBeTruthy();
  });

  it("on Customers opens the new Customer form straight away", async () => {
    await tab("Customers");
    await fireEvent.press(screen.getByRole("button", { name: "New Customer" }));
    expect(screen.queryByText("Make something new")).toBeNull();
    expect(
      screen.getByRole("button", { name: "Fill in from phone contacts" }),
    ).toBeTruthy();
  });

  it("on Documents keeps the sheet", async () => {
    await tab("Documents");
    await fireEvent.press(
      screen.getByRole("button", {
        name: "New Quotation, Invoice, Payment or Customer",
      }),
    );
    expect(screen.getByText("Make something new")).toBeTruthy();
  });

  it("is not on Money", async () => {
    await tab("Money");
    expect(
      screen.getByRole("tab", { name: "Money", selected: true }),
    ).toBeTruthy();
    expect(screen.queryAllByRole("button", { name: /^New/ })).toHaveLength(0);
  });
});

describe("the tabs", () => {
  it("keep each name on one line, growing with the text size only up to 1.3 times and shrinking to 80% at most", () => {
    for (const name of ["Home", "Customers", "Documents", "Money"]) {
      const text = within(screen.getByRole("tab", { name })).getByText(name);
      expect(text.props).toMatchObject({
        numberOfLines: 1,
        maxFontSizeMultiplier: 1.3,
        minimumFontScale: 0.8,
      });
    }
  });
});

describe("a new Quotation left with Back", () => {
  const press = (name: string | RegExp) =>
    fireEvent.press(screen.getByRole("button", { name }));
  const drafts = () => documents(db, Date.now).list();
  /** New Quotation for the one Customer, who has one open Job: the lines step opens. */
  const startOne = async () => {
    const p = people(db, () => "2026-01-01");
    const tendai = p.addCustomer({
      kind: "person",
      name: "Tendai Moyo",
      phones: [{ number: "077 123 4567", tag: "" }],
      whatsapp: "",
      email: "",
      address: noAddress,
      taxNumber: "",
      firstSiteName: "Home",
      note: "",
    });
    p.addJob(tendai, {
      title: "Kitchen rewiring",
      siteId: p.sites(tendai)[0]!.id,
    });
    await press("New Quotation, Invoice, Payment or Customer");
    await press(/^Quotation, /);
    await press("Tendai Moyo");
    expect(screen.getByText("What are you quoting for?")).toBeTruthy();
    expect(drafts()).toHaveLength(1);
  };
  /** The top bar's Back on the step on top, which is drawn last. */
  const goBack = () =>
    fireEvent.press(screen.getAllByRole("button", { name: "Back" }).at(-1)!);

  it("leaves no Draft when nothing was put in it, but only once its first step closes", async () => {
    await startOne();
    await goBack();
    expect(drafts()).toHaveLength(1);
    await goBack();
    expect(drafts()).toEqual([]);
  });

  it("does not show the Draft that went on the screen gone back to", async () => {
    await tab("Documents");
    await startOne();
    await goBack();
    await goBack();
    expect(drafts()).toEqual([]);
    expect(screen.queryByText(/Tendai Moyo/)).toBeNull();
  });

  it("keeps the Draft when it has a line", async () => {
    await startOne();
    const d = documents(db, Date.now);
    d.setLines(drafts()[0]!.id, [
      {
        priceListItemId: null,
        description: "Labour",
        unit: "",
        quantity: 1_000,
        unitPrice: 5_000,
      },
    ]);
    await goBack();
    await goBack();
    expect(drafts()).toHaveLength(1);
    await tab("Documents");
    expect(screen.getByText(/Tendai Moyo/)).toBeTruthy();
  });
});
