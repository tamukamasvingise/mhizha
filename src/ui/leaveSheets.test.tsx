// Back on a form in a sheet (spec 2P-2): when it has changed, it asks
// "Discard your changes?" first; when it hasn't, it just closes.
import { fireEvent, screen } from "@testing-library/react-native";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Db } from "../db";
import { renderScreens } from "../fakes/screens";
import { noAddress, people } from "../people";
import { CustomerScreen } from "../people/screens/CustomerScreen";
import { addPriceItem, priceItems } from "../prices/priceList";
import { PriceListScreen } from "../prices/screens/PriceListScreen";
import { startNew } from "../setup/store";
import { freshDb } from "../testing";

// Reminders are set on the phone through expo-notifications, which needs the phone.
vi.mock("../reminders/expo", () => ({
  askToNotify: async () => "granted",
  notifyPermission: async () => "granted",
  syncReminders: async () => {},
  syncRemindersIfChanged: async () => {},
}));

const NOW = Date.parse("2026-11-27T12:00:00Z");
let db: Db;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  db = freshDb();
  startNew(db, "2026-01-01");
});

afterEach(() => {
  vi.useRealTimers();
});

const press = (name: string | RegExp) =>
  fireEvent.press(screen.getByRole("button", { name }));
const asks = () => screen.queryByText("Discard your changes?") !== null;

describe("a Price list item sheet", () => {
  const open = async () => {
    addPriceItem(db, { name: "Labour", unit: "day", unitPrice: "40" });
    await renderScreens(db, { screen: "review" }, () => (
      <PriceListScreen onBack={() => {}} />
    ));
    await press(/^Labour/);
  };

  it("closes at once when nothing was changed", async () => {
    await open();
    await press("Close");
    expect(asks()).toBe(false);
    expect(screen.queryByText("Change item")).toBeNull();
  });

  it("asks before closing a changed item; Keep editing keeps the typing", async () => {
    await open();
    await fireEvent.changeText(screen.getByLabelText("Unit price (US$)"), "45");
    await press("Close");
    expect(asks()).toBe(true);
    await press("Keep editing");
    expect(screen.getByLabelText("Unit price (US$)").props.value).toBe("45");
  });

  it("Discard changes closes the sheet and saves nothing", async () => {
    await open();
    await fireEvent.changeText(screen.getByLabelText("Unit price (US$)"), "45");
    await press("Close");
    await press("Discard changes");
    expect(screen.queryByText("Change item")).toBeNull();
    expect(priceItems(db)[0]!.unitPrice).toBe(4_000);
  });
});

describe("the sheets on a Customer", () => {
  let tendai: string;
  const open = async () => {
    tendai = people(db, () => "2026-11-27").addCustomer({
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
    await renderScreens(db, { screen: "customer", id: tendai }, (_sub, nav) => (
      <CustomerScreen id={tendai} nav={nav} />
    ));
  };

  it("a note: closes at once when nothing was typed, asks once something was", async () => {
    await open();
    await press("Add note");
    await press("Close");
    expect(asks()).toBe(false);
    expect(screen.queryByText("Add a note")).toBeNull();

    await press("Add note");
    await fireEvent.changeText(screen.getByLabelText("Note"), "Gate code 1234");
    await press("Close");
    expect(asks()).toBe(true);
    await press("Discard changes");
    expect(screen.queryByText("Add a note")).toBeNull();
    expect(people(db, () => "2026-11-27").notes(tendai)).toEqual([]);
  });

  it("an opening balance: asks before closing once an amount was typed", async () => {
    await open();
    await press("Add opening balance");
    await fireEvent.changeText(
      screen.getByLabelText("Amount still owed (US$)"),
      "120",
    );
    await press("Close");
    expect(asks()).toBe(true);
    await press("Keep editing");
    expect(screen.getByLabelText("Amount still owed (US$)").props.value).toBe(
      "120",
    );
  });
});
