// The Payment screen (spec section 6), driven as the User drives it: what is
// typed, what is shown, and what is saved.
import { fireEvent, screen } from "@testing-library/react-native";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Db } from "../../db";
import { documents, type Documents } from "../../documents";
import { announced } from "../../fakes/reactNative";
import { DocumentScreenStandIn, renderScreens } from "../../fakes/screens";
import { customerOwes } from "../../ledger";
import type { Sub } from "../../navigation";
import { noAddress, people } from "../../people";
import {
  emptyBusiness,
  saveBusinessDetails,
  startNew,
} from "../../setup/store";
import { freshDb, signedUser } from "../../testing";
import { payments } from "..";
import { PaymentScreen } from "./PaymentScreen";

// 27 November 2026, 14:00 in Harare.
const NOW = Date.parse("2026-11-27T12:00:00Z");
let db: Db;
let d: Documents;
let tendai: string;
let kitchen: string;

/** Issues an Invoice of `cents` for the kitchen Job. */
function invoice(cents: number): string {
  const id = d.newInvoice(tendai);
  d.setJob(id, kitchen);
  d.setLines(id, [
    {
      priceListItemId: null,
      description: "Labour",
      unit: "",
      quantity: 1_000,
      unitPrice: cents,
    },
  ]);
  d.issue(id);
  return id;
}

const draw = (sub: Sub, nav: Parameters<typeof PaymentScreen>[0]["nav"]) =>
  sub.screen === "payment" ? (
    <PaymentScreen
      customerId={sub.customerId}
      startsOn={sub.startsOn}
      nav={nav}
    />
  ) : (
    <DocumentScreenStandIn sub={sub} />
  );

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
  const p = people(db, () => "2026-11-27");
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
  kitchen = p.addJob(tendai, {
    title: "Kitchen rewiring",
    siteId: p.sites(tendai)[0]!.id,
  });
  d = documents(db, Date.now);
});

afterEach(() => {
  vi.useRealTimers();
});

const press = (name: string) =>
  fireEvent.press(screen.getByRole("button", { name }));

describe("recording a Payment", () => {
  it("pays part of an open Invoice and issues a Receipt for it", async () => {
    const inv = invoice(10_000);
    const { top } = await renderScreens(
      db,
      { screen: "payment", customerId: tendai },
      draw,
    );

    expect(screen.getByText("Tendai Moyo")).toBeTruthy();
    await fireEvent.changeText(
      screen.getByLabelText("Amount received (US$)"),
      "60",
    );
    await press("Check Payment");

    expect(
      screen.getByLabelText(
        "Tendai Moyo paid US$60.00, Cash, received 27 November 2026",
      ),
    ).toBeTruthy();
    expect(screen.getByText("Left to pay: US$40.00")).toBeTruthy();
    await press("Save and issue Receipt");

    expect(customerOwes(db, tendai)).toBe(4_000);
    const receipt = top();
    expect(receipt.screen).toBe("document");
    const saved = payments(db, Date.now).receipt(
      (receipt as { id: string }).id,
    );
    expect([
      saved.number,
      saved.amount,
      saved.method,
      saved.dateReceived,
    ]).toEqual(["REC-0001", 6_000, "Cash", "2026-11-27"]);
    expect(
      payments(db, Date.now)
        .owing(tendai)
        .map((o) => [o.id, o.owed]),
    ).toEqual([[inv, 4_000]]);
  });

  it("pays the oldest open Invoice first, then the next", async () => {
    invoice(10_000);
    invoice(5_000);
    await renderScreens(db, { screen: "payment", customerId: tendai }, draw);

    await fireEvent.changeText(
      screen.getByLabelText("Amount received (US$)"),
      "120",
    );
    await press("Check Payment");

    expect(
      screen.getByLabelText("INV-0001 · Kitchen rewiring, ✓ Paid in full"),
    ).toBeTruthy();
    expect(
      screen.getByLabelText(
        "INV-0002 · Kitchen rewiring, Left to pay: US$30.00",
      ),
    ).toBeTruthy();
    await press("Save and issue Receipt");

    expect(customerOwes(db, tendai)).toBe(3_000);
  });

  it("keeps money more than the Invoices take as Credit, and says so before saving", async () => {
    invoice(10_000);
    await renderScreens(db, { screen: "payment", customerId: tendai }, draw);

    await fireEvent.changeText(
      screen.getByLabelText("Amount received (US$)"),
      "120",
    );
    expect(
      screen.getByText("US$20.00 is more than the ticked items take"),
    ).toBeTruthy();
    await press("Check Payment");

    expect(
      screen.getByLabelText(
        "Kept as Credit, Tendai Moyo's money, held for their next Invoice",
      ),
    ).toBeTruthy();
    await press("Save and issue Receipt");

    expect(customerOwes(db, tendai)).toBe(0);
    expect(payments(db, Date.now).creditHeld(tendai)).toBe(2_000);
  });

  it("saves nothing until an amount is typed, and says what is missing", async () => {
    invoice(10_000);
    const { top } = await renderScreens(
      db,
      { screen: "payment", customerId: tendai },
      draw,
    );

    await press("Check Payment");

    expect(
      screen.getByText("! Enter the amount received, more than US$0.00."),
    ).toBeTruthy();
    expect(announced.at(-1)).toMatch(/^Not ready\. Enter the amount received/);
    expect(top()).toEqual({ screen: "payment", customerId: tendai });
    expect(customerOwes(db, tendai)).toBe(10_000);
  });

  it("with an Invoice ticked but no amount, says only that the amount is missing", async () => {
    invoice(10_000);
    await renderScreens(db, { screen: "payment", customerId: tendai }, draw);
    await press("Check Payment");
    expect(
      screen.getByText("! Enter the amount received, more than US$0.00."),
    ).toBeTruthy();
    expect(
      screen.queryByText(/Tick the Invoices this Payment is for/),
    ).toBeNull();
  });

  it("asks before closing a changed amount on one Invoice", async () => {
    invoice(10_000);
    await renderScreens(db, { screen: "payment", customerId: tendai }, draw);
    await fireEvent.changeText(
      screen.getByLabelText("Amount received (US$)"),
      "60",
    );
    await press("Change what this Payment pays");
    await press("Change the amount on INV-0001");
    await press("Close");
    expect(screen.queryByText("Discard your changes?")).toBeNull();
    await press("Change the amount on INV-0001");
    await fireEvent.changeText(
      screen.getByLabelText("Amount from this Payment (US$)"),
      "50",
    );
    await press("Close");
    expect(screen.getByText("Discard your changes?")).toBeTruthy();
  });
});

describe("recording a Payment from an Invoice", () => {
  const amount = () =>
    screen.getByLabelText("Amount received (US$)").props.value;
  const ticked = () =>
    screen
      .getAllByRole("checkbox", { checked: true })
      .map((x) => String(x.props.accessibilityLabel).split(",")[0]);

  it("ticks only that Invoice and fills in what is left to pay on it", async () => {
    const older = invoice(10_000);
    const newer = invoice(5_000);
    payments(db, Date.now).record({
      customerId: tendai,
      amount: 1_250,
      dateReceived: "2026-11-27",
      method: "cash",
      otherDescription: "",
      parts: [{ invoiceId: newer, amount: 1_250 }],
      separate: false,
    });
    await renderScreens(
      db,
      {
        screen: "payment",
        customerId: tendai,
        startsOn: { kind: "invoice", id: newer },
      },
      draw,
    );

    expect(ticked()).toEqual(["INV-0002"]);
    expect(amount()).toBe("37.50");
    await press("Check Payment");
    expect(
      screen.getByLabelText("INV-0002 · Kitchen rewiring, ✓ Paid in full"),
    ).toBeTruthy();
    await press("Save and issue Receipt");
    expect(
      payments(db, Date.now)
        .owing(tendai)
        .map((o) => [o.id, o.owed]),
    ).toEqual([[older, 10_000]]);
  });

  it("takes a smaller amount for a part payment", async () => {
    invoice(10_000);
    const newer = invoice(5_000);
    await renderScreens(
      db,
      {
        screen: "payment",
        customerId: tendai,
        startsOn: { kind: "invoice", id: newer },
      },
      draw,
    );
    await fireEvent.changeText(
      screen.getByLabelText("Amount received (US$)"),
      "20",
    );
    await press("Check Payment");
    expect(
      screen.getByLabelText(
        "INV-0002 · Kitchen rewiring, Left to pay: US$30.00",
      ),
    ).toBeTruthy();
  });

  const tick = (number: string) =>
    fireEvent.press(
      screen.getByRole("checkbox", { name: new RegExp(`^${number},`) }),
    );

  it("makes the amount follow the ticked Invoices until one is typed, so ticking another never moves the money", async () => {
    invoice(10_000);
    const newer = invoice(5_000);
    await renderScreens(
      db,
      {
        screen: "payment",
        customerId: tendai,
        startsOn: { kind: "invoice", id: newer },
      },
      draw,
    );
    await tick("INV-0001");
    expect(amount()).toBe("150.00");
    await tick("INV-0002");
    expect(amount()).toBe("100.00");
    await tick("INV-0001");
    expect(amount()).toBe("");
    await tick("INV-0002");
    await tick("INV-0001");
    await press("Check Payment");
    expect(
      screen.getByLabelText("INV-0001 · Kitchen rewiring, ✓ Paid in full"),
    ).toBeTruthy();
    expect(
      screen.getByLabelText("INV-0002 · Kitchen rewiring, ✓ Paid in full"),
    ).toBeTruthy();
  });

  it("follows a changed amount on a ticked Invoice too", async () => {
    invoice(10_000);
    const newer = invoice(5_000);
    await renderScreens(
      db,
      {
        screen: "payment",
        customerId: tendai,
        startsOn: { kind: "invoice", id: newer },
      },
      draw,
    );
    await press("Change the amount on INV-0002");
    await fireEvent.changeText(
      screen.getByLabelText("Amount from this Payment (US$)"),
      "20",
    );
    await press("Use this amount");
    expect(amount()).toBe("20.00");
    await tick("INV-0001");
    expect(amount()).toBe("120.00");
  });

  it.each(["20", ""])("never overwrites a typed amount (%j)", async (typed) => {
    invoice(10_000);
    const newer = invoice(5_000);
    await renderScreens(
      db,
      {
        screen: "payment",
        customerId: tendai,
        startsOn: { kind: "invoice", id: newer },
      },
      draw,
    );
    await fireEvent.changeText(
      screen.getByLabelText("Amount received (US$)"),
      typed,
    );
    await tick("INV-0001");
    expect(amount()).toBe(typed);
  });

  it("keeps more than the filled-in amount as Credit, and says so before saving", async () => {
    const id = invoice(5_000);
    await renderScreens(
      db,
      {
        screen: "payment",
        customerId: tendai,
        startsOn: { kind: "invoice", id: id },
      },
      draw,
    );
    await fireEvent.changeText(
      screen.getByLabelText("Amount received (US$)"),
      "80",
    );
    expect(
      screen.getByText("US$30.00 is more than the ticked items take"),
    ).toBeTruthy();
    await press("Check Payment");
    await press("Save and issue Receipt");
    expect(customerOwes(db, tendai)).toBe(0);
    expect(payments(db, Date.now).creditHeld(tendai)).toBe(3_000);
  });

  it("leaves without asking when nothing was typed", async () => {
    const id = invoice(10_000);
    await renderScreens(
      db,
      {
        screen: "payment",
        customerId: tendai,
        startsOn: { kind: "invoice", id: id },
      },
      draw,
    );
    await press("Back");
    expect(screen.queryAllByText("Discard your changes?")).toHaveLength(0);
  });

  it("from the Customer still ticks every open Invoice, with no amount filled in", async () => {
    invoice(10_000);
    invoice(5_000);
    await renderScreens(db, { screen: "payment", customerId: tendai }, draw);
    expect(ticked()).toEqual(["INV-0001", "INV-0002"]);
    expect(amount()).toBe("");
    await fireEvent.press(screen.getByRole("checkbox", { name: /^INV-0001,/ }));
    expect(amount()).toBe("");
  });
});

describe("recording a Payment from a Quotation", () => {
  it("ticks only its Deposit, with no amount filled in", async () => {
    invoice(10_000);
    const id = d.newQuotation(tendai);
    d.setJob(id, kitchen);
    d.setLines(id, [
      {
        priceListItemId: null,
        description: "Labour",
        unit: "",
        quantity: 1_000,
        unitPrice: 20_000,
      },
    ]);
    d.issue(id);
    d.accept(id, "2026-11-27");
    await renderScreens(
      db,
      {
        screen: "payment",
        customerId: tendai,
        startsOn: { kind: "deposit", id },
      },
      draw,
    );
    expect(
      screen
        .getAllByRole("checkbox", { checked: true })
        .map((x) => x.props.accessibilityLabel),
    ).toEqual([expect.stringMatching(/^Deposit on QUO-0001,/)]);
    expect(screen.getByLabelText("Amount received (US$)").props.value).toBe("");
  });
});
