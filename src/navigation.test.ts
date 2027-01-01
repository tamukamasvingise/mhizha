import { describe, expect, it } from "vitest";
import {
  back,
  current,
  layers,
  leaveDraft,
  open,
  openPage,
  openSettingsPage,
  replace,
  selectTab,
  start,
  tabs,
} from "./navigation";

describe("the shell", () => {
  it("opens on Home", () => {
    expect(start).toEqual({ tab: "home", screen: "tab" });
  });

  it("has the four tabs in a fixed order", () => {
    expect(tabs.map((t) => t.label)).toEqual([
      "Home",
      "Customers",
      "Documents",
      "Money",
    ]);
  });

  it("moves between tabs", () => {
    expect(selectTab(start, "money")).toEqual({ tab: "money", screen: "tab" });
  });

  it("opens Settings over the current tab and goes back to it", () => {
    const settings = openPage(selectTab(start, "customers"), "settings");
    expect(settings.screen).toBe("settings");
    expect(back(settings)).toEqual({ tab: "customers", screen: "tab" });
  });

  it("opens the Price list from Settings and goes back to Settings", () => {
    const prices = openPage(
      openPage(selectTab(start, "money"), "settings"),
      "prices",
    );
    expect(prices).toEqual({ tab: "money", screen: "prices" });
    expect(back(prices)).toEqual({ tab: "money", screen: "settings" });
  });

  it("opens the Payment methods from Settings and goes back to Settings", () => {
    const methods = openPage(
      openPage(selectTab(start, "home"), "settings"),
      "methods",
    );
    expect(methods).toEqual({ tab: "home", screen: "methods" });
    expect(back(methods)).toEqual({ tab: "home", screen: "settings" });
  });

  it("opens Help from Settings and goes back to Settings", () => {
    const help = openPage(
      openPage(selectTab(start, "customers"), "settings"),
      "help",
    );
    expect(help).toEqual({ tab: "customers", screen: "help" });
    expect(back(help)).toEqual({ tab: "customers", screen: "settings" });
    expect(back(openPage(help, "report"))).toEqual({
      tab: "customers",
      screen: "settings",
    });
  });

  it("opens Back up from Settings and goes back to Settings", () => {
    const backup = openPage(
      openPage(selectTab(start, "money"), "settings"),
      "backup",
    );
    expect(backup).toEqual({ tab: "money", screen: "backup" });
    expect(back(backup)).toEqual({ tab: "money", screen: "settings" });
  });

  it("opens Restore from Settings and goes back to Settings", () => {
    const restore = openPage(openPage(start, "settings"), "restore");
    expect(restore).toEqual({ tab: "home", screen: "restore" });
    expect(back(restore)).toEqual({ tab: "home", screen: "settings" });
  });

  it("opens Back up from Home (Needs you) and goes back to Home", () => {
    const backup = openPage(start, "backup");
    expect(current(backup)).toBeNull();
    expect(back(backup)).toEqual(start);
  });

  it("goes back to Home from another tab, then lets the phone close the app", () => {
    const fromDocuments = back({ tab: "documents", screen: "tab" });
    expect(fromDocuments).toEqual(start);
    expect(back(start)).toBe("exit");
  });
});

describe("Settings pages", () => {
  it("open from Settings and go back to Settings", () => {
    const settings = openPage(start, "settings");
    const page = openSettingsPage(settings, "numbers");
    expect(page).toEqual({ tab: "home", screen: "settings", page: "numbers" });
    expect(back(page)).toEqual({ tab: "home", screen: "settings" });
  });

  it("open from the Finish setting up card over Home and go back to Home", () => {
    const page = open(start, { screen: "settings-page", page: "look" });
    expect(current(page)).toEqual({ screen: "settings-page", page: "look" });
    expect(back(page)).toEqual(start);
  });
});

describe("sub screens", () => {
  it("opens a Customer over the Customers tab, then a Job over it, and back returns one at a time", () => {
    const list = selectTab(start, "customers");
    const customer = open(list, { screen: "customer", id: "c1" });
    const job = open(customer, { screen: "job", id: "j1" });
    expect(current(job)).toEqual({ screen: "job", id: "j1" });
    expect(back(job)).toEqual(customer);
    expect(back(customer)).toEqual(list);
  });

  it("a saved form gives way to what it made", () => {
    const form = open(selectTab(start, "customers"), {
      screen: "customer-form",
    });
    const made = replace(form, { screen: "customer", id: "c1" });
    expect(made.subs).toEqual([{ screen: "customer", id: "c1" }]);
    expect(back(made)).toEqual({ tab: "customers", screen: "tab" });
  });

  it("changing tab closes the sub screens", () => {
    const customer = open(selectTab(start, "customers"), {
      screen: "customer",
      id: "c1",
    });
    expect(selectTab(customer, "home")).toEqual(start);
    expect(current(start)).toBeNull();
  });
});

describe("How this works", () => {
  it("opens its Help topic over a screen and goes back to it", () => {
    const payment = open(selectTab(start, "documents"), {
      screen: "payment",
      customerId: "c1",
    });
    const topic = open(payment, { screen: "help-topic", id: "deposit-credit" });
    expect(current(topic)).toEqual({
      screen: "help-topic",
      id: "deposit-credit",
    });
    expect(back(topic)).toEqual(payment);
  });

  it("goes back to the Settings page it was opened from", () => {
    const page = openSettingsPage(openPage(start, "settings"), "start");
    expect(
      back(open(page, { screen: "help-topic", id: "start-date" })),
    ).toEqual(page);
  });
});

describe("the problem report screen", () => {
  it("opens from Settings and goes back to Settings", () => {
    const settings = openPage(selectTab(start, "money"), "settings");
    const report = openPage(settings, "report");
    expect(report.screen).toBe("report");
    expect(back(report)).toEqual(settings);
  });

  it("opens from the check banner on a tab and goes back to that tab", () => {
    const tab = selectTab(start, "customers");
    expect(back(openPage(tab, "report"))).toEqual(tab);
  });
});

describe("making an Invoice step by step", () => {
  const customer = { screen: "customer", id: "c1" } as const;
  const step = (s: "who" | "job" | "lines" | "check", id?: string) =>
    id
      ? ({ screen: "invoice-step", step: s, id } as const)
      : ({ screen: "invoice-step", step: s } as const);

  it("each step opens on top, so back goes to the step before", () => {
    let place = open(selectTab(start, "customers"), customer);
    place = open(place, step("job", "d1"));
    place = open(place, step("lines", "d1"));
    expect(current(back(place) as typeof place)).toEqual(step("job", "d1"));
  });

  it("leaving the Draft closes every step of it and can open what it became", () => {
    let place = open(selectTab(start, "customers"), customer);
    for (const s of ["who", "job", "lines", "check"] as const)
      place = open(place, step(s, "d1"));
    expect(leaveDraft(place, "d1").subs).toEqual([customer]);
    expect(
      leaveDraft(place, "d1", { screen: "document", id: "d1" }).subs,
    ).toEqual([customer, { screen: "document", id: "d1" }]);
  });

  it("leaving the Draft also closes its preview", () => {
    let place = open(selectTab(start, "documents"), step("check", "d1"));
    place = open(place, { screen: "preview", id: "d1" });
    expect(leaveDraft(place, "d1").subs ?? []).toEqual([]);
  });
});

describe("the screens kept underneath", () => {
  it("keeps the tab under a Customer and the Customer under its form", () => {
    const customer = open(selectTab(start, "customers"), {
      screen: "customer",
      id: "c1",
    });
    const form = open(customer, { screen: "customer-form", id: "c1" });
    expect(layers(form)).toEqual([
      { tab: "customers", screen: "tab" },
      customer,
      form,
    ]);
  });

  it("keeps the tab and Settings under a Settings page", () => {
    const page = openSettingsPage(openPage(start, "settings"), "business");
    expect(layers(page)).toEqual([
      start,
      { tab: "home", screen: "settings" },
      page,
    ]);
  });

  it("shows a tab alone", () => {
    expect(layers(selectTab(start, "money"))).toEqual([
      { tab: "money", screen: "tab" },
    ]);
  });

  it("keeps the screens underneath the same when one more opens over them", () => {
    const customer = open(start, { screen: "customer", id: "c1" });
    const job = open(customer, { screen: "job", id: "j1" });
    expect(layers(job).slice(0, -1)).toEqual(layers(customer));
    expect(layers(back(job) as typeof job)).toEqual(layers(customer));
  });
});
