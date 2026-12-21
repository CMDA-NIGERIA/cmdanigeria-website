import { describe, expect, it } from "vitest";
import {
  CALENDAR_2027,
  daysInMonthFor,
  defaultMonth,
  eventsInMonth,
  formatRange,
  formatWeekdays,
  hasEnded,
  monthCounts,
  monthGrid,
  upcomingCalendarEvents,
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

describe("upcoming calendar events for the Events page", () => {
  it("lists every event before the year starts, in date order", () => {
    const list = upcomingCalendarEvents([], new Date("2026-12-21T12:00:00Z"));
    expect(list).toHaveLength(15);
    expect(list[0]!.id).toBe("gcm");
    expect(list.at(-1)!.id).toBe("ifehl-4");
  });

  it("drops events that have finished", () => {
    const list = upcomingCalendarEvents([], new Date("2027-05-03T12:00:00Z"));
    expect(list.map((e) => e.id)).not.toContain("ezpmc");
    expect(list[0]!.id).toBe("imm-west");
  });

  it("keeps a date-TBC event until its month is over", () => {
    expect(hasEnded(byId("americas-retreat"), new Date("2027-10-31T12:00:00Z"))).toBe(false);
    expect(hasEnded(byId("americas-retreat"), new Date("2027-11-01T12:00:00Z"))).toBe(true);
  });

  it("lets a CMS event with the same name or short name replace the placeholder", () => {
    const today = new Date("2026-12-21T12:00:00Z");
    const ids = upcomingCalendarEvents(["GCM 2027", "National Conference"], today).map((e) => e.id);
    expect(ids).not.toContain("gcm");
    expect(ids).not.toContain("national-conference");
    expect(ids).toContain("ifehl-1");
  });
});

describe("placeholder matching", () => {
  it("doesn't let a broad CMS title hide several events", () => {
    const today = new Date("2026-12-21T12:00:00Z");
    const ids = upcomingCalendarEvents(["IfEHL", "IMM"], today).map((e) => e.id);
    expect(ids.filter((id) => id.startsWith("ifehl"))).toHaveLength(4);
    expect(ids.filter((id) => id.startsWith("imm"))).toHaveLength(3);
    const one = upcomingCalendarEvents(["IfEHL 2nd Cohort — Abuja"], today).map((e) => e.id);
    expect(one).not.toContain("ifehl-2");
    expect(one).toContain("ifehl-1");
  });
});
