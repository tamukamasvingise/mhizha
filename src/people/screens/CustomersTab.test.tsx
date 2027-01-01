// The Customers tab stays open under the screens opened from it (the shell
// keeps each screen Back returns to), so each return to it must show the
// Customers added meanwhile.
import { render, screen } from "@testing-library/react-native";
import { beforeEach, describe, expect, it } from "vitest";
import type { Db } from "../../db";
import { resetPhone } from "../../fakes/reactNative";
import { Records } from "../../shell/Records";
import {
  emptyBusiness,
  saveBusinessDetails,
  startNew,
} from "../../setup/store";
import { freshDb, signedUser } from "../../testing";
import { Visit } from "../../ui/leave";
import { noAddress, people } from "..";
import { CustomersTab } from "./CustomersTab";

let db: Db;

beforeEach(() => {
  resetPhone();
  db = freshDb();
  startNew(db, "2026-01-01");
  saveBusinessDetails(
    db,
    { ...emptyBusiness(), name: "Demo Building Services" },
    "2026-01-01",
  );
  signedUser(db, { name: "Farai Chikore" });
});

const tab = (visit: number) => (
  <Records
    opened={{ ok: true, db, upgraded: null }}
    onReplaced={() => {}}
    checked={{ failed: false, results: [] }}
    generation={0}
  >
    <Visit.Provider value={visit}>
      <CustomersTab nav={{ open: () => {} }} />
    </Visit.Provider>
  </Records>
);

describe("Customers tab", () => {
  it("shows a Customer added while it was underneath, once it is back on top", async () => {
    const shown = await render(tab(1));
    expect(screen.getByText("No Customers yet")).toBeTruthy();

    people(db, () => "2026-11-27").addCustomer({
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
    await shown.rerender(tab(2));

    expect(screen.queryByText("No Customers yet")).toBeNull();
    expect(screen.getByText("Tendai Moyo")).toBeTruthy();
  });
});
