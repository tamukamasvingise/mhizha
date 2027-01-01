// Issuing an Invoice through its steps (spec section 5), driven as the User
// drives it: what is typed, what is shown, and what is saved.
import { fireEvent, screen } from "@testing-library/react-native";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Db } from "../../db";
import { documents } from "../../documents";
import { DocumentScreenStandIn, renderScreens } from "../../fakes/screens";
import { customerOwes } from "../../ledger";
import type { Sub } from "../../navigation";
import { noAddress, people } from "../../people";
import type { Nav } from "../../people/screens/common";
import {
  emptyBusiness,
  saveBusinessDetails,
  startNew,
} from "../../setup/store";
import { freshDb, signedUser } from "../../testing";
import { InvoiceStepScreen } from "./InvoiceSteps";

// 27 November 2026, 14:00 in Harare.
const NOW = Date.parse("2026-11-27T12:00:00Z");
let db: Db;
let tendai: string;

const draw = (sub: Sub, nav: Nav) =>
  sub.screen === "invoice-step" ? (
    <InvoiceStepScreen
      step={sub.step}
      id={sub.id}
      type={sub.type}
      reentry={sub.reentry}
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
  p.addJob(tendai, {
    title: "Kitchen rewiring",
    siteId: p.sites(tendai)[0]!.id,
  });
});

afterEach(() => {
  vi.useRealTimers();
});

const press = (name: string | RegExp) =>
  fireEvent.press(screen.getByRole("button", { name }));

describe("issuing an Invoice through the steps", () => {
  it("picks the Customer and their one Job, takes a typed line, and issues it", async () => {
    const { top } = await renderScreens(
      db,
      { screen: "invoice-step", step: "who" },
      draw,
    );

    await fireEvent.press(screen.getByText("Tendai Moyo"));
    // With one open Job it is chosen, and the steps go on to the lines.
    expect(top()).toMatchObject({ screen: "invoice-step", step: "lines" });
    // The Job step was skipped, so the lines say which Job they are for.
    expect(screen.getByText("Tendai Moyo · Kitchen rewiring")).toBeTruthy();
    expect(
      screen.getByText(
        "No lines yet. Add what you are charging for: labour, materials, call-out.",
      ),
    ).toBeTruthy();

    await press("Type a line");
    // The first line starts as the Job's work.
    expect(screen.getByLabelText("Description").props.value).toBe(
      "Kitchen rewiring",
    );
    await fireEvent.changeText(screen.getByLabelText("Quantity"), "2");
    await fireEvent.changeText(
      screen.getByLabelText("Unit price (US$)"),
      "150",
    );
    await press("Add line");
    expect(
      screen.getByLabelText(
        "Kitchen rewiring, 2 × US$150.00, US$300.00. Tap to change it.",
      ),
    ).toBeTruthy();

    await press("Next");
    expect(top()).toMatchObject({ screen: "invoice-step", step: "check" });
    expect(screen.getByLabelText("Invoice to Tendai Moyo")).toBeTruthy();
    await press("Issue INV-0001");
    expect(
      screen.getByText(/^Tendai Moyo will owe you US\$300\.00 from today\./),
    ).toBeTruthy();
    // The Issue sheet's button, under the form's own.
    await fireEvent.press(
      screen.getAllByRole("button", { name: "Issue INV-0001" }).at(-1)!,
    );

    const shown = top();
    expect(shown.screen).toBe("document");
    const issued = documents(db, Date.now).issued((shown as { id: string }).id);
    expect([issued.number, issued.issueDate, issued.total]).toEqual([
      "INV-0001",
      "2026-11-27",
      30_000,
    ]);
    expect(
      issued.lines.map((l) => [l.description, l.quantity, l.unitPrice]),
    ).toEqual([["Kitchen rewiring", 2_000, 15_000]]);
    expect(customerOwes(db, tendai)).toBe(30_000);
  });

  it("keeps a line out until it has a quantity and a price, and says what is missing", async () => {
    const { top } = await renderScreens(
      db,
      { screen: "invoice-step", step: "who" },
      draw,
    );
    await fireEvent.press(screen.getByText("Tendai Moyo"));
    await press("Type a line");
    await fireEvent.changeText(screen.getByLabelText("Quantity"), "");
    await press("Add line");

    expect(
      screen.getByText("! Enter a quantity above zero, like 1 or 2.5."),
    ).toBeTruthy();
    expect(
      screen.getByText("! Enter an amount in US dollars, like 45 or 12.50."),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Add line" })).toBeTruthy();
    const draftId = (top() as { id: string }).id;
    expect(documents(db, Date.now).draft(draftId).lines).toEqual([]);
  });

  it("does not issue an Invoice with no lines", async () => {
    const { top } = await renderScreens(
      db,
      { screen: "invoice-step", step: "who" },
      draw,
    );
    await fireEvent.press(screen.getByText("Tendai Moyo"));
    await press("Next");
    await press("Issue INV-0001");
    await fireEvent.press(
      screen.getAllByRole("button", { name: "Issue INV-0001" }).at(-1)!,
    );

    expect(screen.getByText("! Add at least one line.")).toBeTruthy();
    expect(top()).toMatchObject({ screen: "invoice-step", step: "check" });
    const draftId = (top() as { id: string }).id;
    expect(documents(db, Date.now).draft(draftId).type).toBe("INV");
    expect(customerOwes(db, tendai)).toBe(0);
  });

  it('asks "Discard your changes?" before closing a changed line, and not an untouched one', async () => {
    await renderScreens(db, { screen: "invoice-step", step: "who" }, draw);
    await fireEvent.press(screen.getByText("Tendai Moyo"));
    await press("Type a line");
    await press("Close");
    expect(screen.queryByText("Discard your changes?")).toBeNull();
    expect(screen.queryByText("Add a line")).toBeNull();

    await press("Type a line");
    await fireEvent.changeText(
      screen.getByLabelText("Unit price (US$)"),
      "150",
    );
    await press("Close");
    expect(screen.getByText("Discard your changes?")).toBeTruthy();
    await press("Discard changes");
    expect(screen.queryByText("Add a line")).toBeNull();
  });
});
