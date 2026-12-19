import { describe, expect, it } from "vitest";
import {
  CALENDAR_2027,
  daysInMonthFor,
  defaultMonth,
  eventsInMonth,
  formatRange,
  formatWeekdays,
  monthCounts,
  monthGrid,
} from "./calendar-2027";

const byId = (id: string) => CALENDAR_2027.find((e) => e.id === id)!;

describe("2027 calendar", () => {
  it("counts events per month like the printed calendar", () => {
    expect(monthCounts()).toEqual([0, 1, 1, 3, 3, 0, 1, 2, 1, 1, 2, 0]);
  });

  it("carries April zonal conferences into May as continued", () => {
    const may = eventsInMonth(4);
    expect(may.filter((e) => e.continued).map((e) => e.event.id)).toEqual(["ezpmc", "nzpmc"]);
    expect(may.filter((e) => !e.continued)).toHaveLength(3);
  });

  it("lists date-to-be-confirmed events in their month", () => {
    expect(eventsInMonth(9).map((e) => e.event.id)).toEqual(["americas-retreat"]);
    expect(formatRange(byId("americas-retreat"))).toBe("Date to be confirmed");
    expect(formatWeekdays(byId("americas-retreat"))).toBeNull();
  });

  it("formats ranges and weekdays", () => {
    expect(formatRange(byId("gcm"))).toBe("26 – 27 Feb");
    expect(formatRange(byId("ezpmc"))).toBe("30 Apr – 2 May");
    expect(formatWeekdays(byId("gcm"))).toBe("Fri – Sat · 2 days");
  });

  it("splits cross-month days", () => {
    expect(daysInMonthFor(byId("ezpmc"), 3)).toEqual([30]);
    expect(daysInMonthFor(byId("ezpmc"), 4)).toEqual([1, 2]);
  });

  it("builds Sunday-first month grids", () => {
    const feb = monthGrid(1);
    expect(feb.indexOf(1)).toBe(1); // 1 Feb 2027 is a Monday
    expect(feb.length % 7).toBe(0);
  });

  it("opens on the next month with events", () => {
    expect(defaultMonth(new Date("2026-12-19T12:00:00Z"))).toBe(1);
    expect(defaultMonth(new Date("2027-05-24T12:00:00Z"))).toBe(4);
    expect(defaultMonth(new Date("2027-06-10T12:00:00Z"))).toBe(6);
    expect(defaultMonth(new Date("2028-01-10T12:00:00Z"))).toBe(1);
  });
});
