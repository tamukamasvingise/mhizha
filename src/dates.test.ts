import { afterEach, describe, expect, it, vi } from "vitest";
import { dateOf, longDate, plainDate, shortDate, today } from "./dates";

describe("plain dates", () => {
  afterEach(() => vi.useRealTimers());

  it("is today in Harare, the Business's day, whatever the phone's own time zone", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(Date.UTC(2026, 10, 27, 22, 30)));
    expect(today()).toBe("2026-11-28");
    vi.setSystemTime(new Date(Date.UTC(2026, 10, 27, 21, 59)));
    expect(today()).toBe("2026-11-27");
  });

  it("reads a day picked on the calendar as that day, not in UTC", () => {
    expect(plainDate(new Date(2026, 10, 27, 23, 30))).toBe("2026-11-27");
    expect(plainDate(new Date(2026, 0, 5, 0, 10))).toBe("2026-01-05");
  });

  it("turns back into a local Date for the date picker", () => {
    const d = dateOf("2026-11-27");
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([
      2026, 10, 27,
    ]);
  });

  it("is shown as 26 Nov 2026, or 26 November 2026 in full", () => {
    expect(shortDate("2026-11-26")).toBe("26 Nov 2026");
    expect(longDate("2026-09-01")).toBe("1 September 2026");
  });
});
