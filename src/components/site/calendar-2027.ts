/**
 * CMDA Nigeria 2027 calendar of events and programmes.
 * Dates are inclusive ISO days (YYYY-MM-DD). An event with `month` and no
 * `start` has a date still to be confirmed.
 */

export const CALENDAR_YEAR = 2027;

export type CalendarCategory = "governance" | "leadership" | "conference" | "missions" | "retreat";

export interface CalendarEvent {
  id: string;
  title: string;
  short?: string;
  start?: string;
  end?: string;
  /** 0-based month, used for events whose date is to be confirmed. */
  month?: number;
  location?: string;
  category: CalendarCategory;
  pending?: boolean;
}

export const CATEGORY_LABELS: Record<CalendarCategory, string> = {
  governance: "Governance",
  leadership: "Leadership training",
  conference: "Conference",
  missions: "Medical missions",
  retreat: "Retreat",
};

export const CALENDAR_2027: CalendarEvent[] = [
  {
    id: "gcm",
    title: "General Council Meeting",
    short: "GCM",
    start: "2027-02-26",
    end: "2027-02-27",
    category: "governance",
  },
  {
    id: "ifehl-1",
    title: "IfEHL 1st Cohort",
    start: "2027-03-07",
    end: "2027-03-14",
    location: "Enugu",
    category: "leadership",
  },
  {
    id: "wzpmc",
    title: "Western Zonal Prayer and Mission Conference",
    short: "WZPMC",
    start: "2027-04-16",
    end: "2027-04-18",
    category: "conference",
  },
  {
    id: "ezpmc",
    title: "Eastern Zonal Prayer and Mission Conference",
    short: "EZPMC",
    start: "2027-04-30",
    end: "2027-05-02",
    category: "conference",
  },
  {
    id: "nzpmc",
    title: "Northern Zonal Prayer and Mission Conference",
    short: "NZPMC",
    start: "2027-04-30",
    end: "2027-05-02",
    category: "conference",
  },
  {
    id: "imm-west",
    title: "IMM West",
    start: "2027-05-15",
    end: "2027-05-21",
    category: "missions",
  },
  {
    id: "ifehl-2",
    title: "IfEHL 2nd Cohort",
    start: "2027-05-16",
    end: "2027-05-23",
    location: "Abuja",
    category: "leadership",
  },
  {
    id: "icmda-wa",
    title: "ICMDA West Africa Regional Conference",
    start: "2027-05-27",
    end: "2027-05-30",
    location: "Ghana",
    category: "conference",
  },
  {
    id: "imm-north",
    title: "IMM North",
    start: "2027-07-24",
    end: "2027-07-30",
    category: "missions",
  },
  {
    id: "ifehl-3",
    title: "IfEHL 3rd Cohort",
    start: "2027-08-15",
    end: "2027-08-22",
    location: "Ibadan or Port Harcourt",
    category: "leadership",
    pending: true,
  },
  {
    id: "national-conference",
    title: "National Conference",
    start: "2027-08-19",
    end: "2027-08-22",
    location: "Plateau",
    category: "conference",
  },
  {
    id: "imm-east",
    title: "IMM East",
    start: "2027-09-18",
    end: "2027-09-24",
    category: "missions",
  },
  {
    id: "americas-retreat",
    title: "The Americas In-Person Retreat",
    month: 9,
    location: "Maryland, USA",
    category: "retreat",
  },
  {
    id: "nc-lsm",
    title: "NC/LSM",
    start: "2027-11-11",
    end: "2027-11-14",
    location: "Abuja",
    category: "governance",
  },
  {
    id: "ifehl-4",
    title: "IfEHL 4th Cohort",
    start: "2027-11-14",
    end: "2027-11-21",
    location: "Jos",
    category: "leadership",
  },
];

export const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

const DAY_MS = 86_400_000;

function parseDay(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y!, m! - 1, d!);
}

/** Month (0-based) an event starts in, or its to-be-confirmed month. */
export function startMonth(event: CalendarEvent): number {
  if (event.start) return new Date(parseDay(event.start)).getUTCMonth();
  return event.month ?? 0;
}

/** Inclusive [first, last] UTC day timestamps, or null when undated. */
function range(event: CalendarEvent): [number, number] | null {
  if (!event.start) return null;
  const first = parseDay(event.start);
  return [first, event.end ? parseDay(event.end) : first];
}

export interface MonthEntry {
  event: CalendarEvent;
  /** True when the event began in an earlier month. */
  continued: boolean;
}

/** Events that start in, run into, or are pencilled in for a month. */
export function eventsInMonth(
  month: number,
  events: CalendarEvent[] = CALENDAR_2027,
  year = CALENDAR_YEAR,
): MonthEntry[] {
  const monthStart = Date.UTC(year, month, 1);
  const monthEnd = Date.UTC(year, month + 1, 1) - DAY_MS;
  const entries: MonthEntry[] = [];
  for (const event of events) {
    const r = range(event);
    if (!r) {
      if (event.month === month) entries.push({ event, continued: false });
      continue;
    }
    if (r[1] < monthStart || r[0] > monthEnd) continue;
    entries.push({ event, continued: r[0] < monthStart });
  }
  return entries.sort((a, b) => {
    if (a.continued !== b.continued) return a.continued ? -1 : 1;
    const ra = range(a.event)?.[0] ?? Infinity;
    const rb = range(b.event)?.[0] ?? Infinity;
    return ra - rb;
  });
}

/** Number of events that start (or are pencilled in) in each month. */
export function monthCounts(events: CalendarEvent[] = CALENDAR_2027): number[] {
  const counts = Array.from({ length: 12 }, () => 0);
  for (const event of events) counts[startMonth(event)]! += 1;
  return counts;
}

/** Day numbers in a month covered by an event. */
export function daysInMonthFor(
  event: CalendarEvent,
  month: number,
  year = CALENDAR_YEAR,
): number[] {
  const r = range(event);
  if (!r) return [];
  const days: number[] = [];
  for (let t = r[0]; t <= r[1]; t += DAY_MS) {
    const d = new Date(t);
    if (d.getUTCFullYear() === year && d.getUTCMonth() === month) days.push(d.getUTCDate());
  }
  return days;
}

/** Calendar grid for a month: leading nulls for a Sunday-first week. */
export function monthGrid(month: number, year = CALENDAR_YEAR): (number | null)[] {
  const first = new Date(Date.UTC(year, month, 1)).getUTCDay();
  const length = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const cells: (number | null)[] = Array.from({ length: first }, () => null);
  for (let d = 1; d <= length; d++) cells.push(d);
  while (cells.length % 7) cells.push(null);
  return cells;
}

const SHORT_MONTHS = MONTH_NAMES.map((m) => m.slice(0, 3));
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** "26 – 27 Feb", "30 Apr – 2 May", or "Date to be confirmed". */
export function formatRange(event: CalendarEvent): string {
  const r = range(event);
  if (!r) return "Date to be confirmed";
  const a = new Date(r[0]);
  const b = new Date(r[1]);
  const am = SHORT_MONTHS[a.getUTCMonth()];
  const bm = SHORT_MONTHS[b.getUTCMonth()];
  if (r[0] === r[1]) return `${a.getUTCDate()} ${am}`;
  if (am === bm) return `${a.getUTCDate()} – ${b.getUTCDate()} ${bm}`;
  return `${a.getUTCDate()} ${am} – ${b.getUTCDate()} ${bm}`;
}

/** "Fri – Sat · 2 days", or null when undated. */
export function formatWeekdays(event: CalendarEvent): string | null {
  const r = range(event);
  if (!r) return null;
  const days = Math.round((r[1] - r[0]) / DAY_MS) + 1;
  const a = WEEKDAYS[new Date(r[0]).getUTCDay()];
  const b = WEEKDAYS[new Date(r[1]).getUTCDay()];
  return days === 1 ? a! : `${a} – ${b} · ${days} days`;
}

/** First month with an event that has not finished by `today` (else the first event month). */
export function defaultMonth(today: Date, events: CalendarEvent[] = CALENDAR_2027): number {
  const counts = monthCounts(events);
  const firstEventMonth = counts.findIndex((c) => c > 0);
  const now = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  if (now < Date.UTC(CALENDAR_YEAR, 0, 1)) return firstEventMonth;
  const upcoming = events
    .filter((e) => {
      const r = range(e);
      return r ? r[1] >= now : Date.UTC(CALENDAR_YEAR, (e.month ?? 0) + 1, 1) > now;
    })
    .map(startMonth)
    .sort((a, b) => a - b);
  return upcoming[0] ?? firstEventMonth;
}

function normalizeTitle(value: string): string {
  return value
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** True once an event has fully finished before `today` (UTC day). */
export function hasEnded(event: CalendarEvent, today: Date): boolean {
  const now = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  const r = range(event);
  if (r) return r[1] < now;
  return Date.UTC(CALENDAR_YEAR, (event.month ?? 0) + 1, 1) <= now;
}

/**
 * Calendar events still to come that the CMS doesn't already list. A CMS
 * event whose title matches a calendar event's title or short name (e.g.
 * "GCM") takes its place, so adding full details in the CMS replaces the
 * placeholder automatically.
 */
export function upcomingCalendarEvents(
  cmsTitles: string[],
  today: Date,
  events: CalendarEvent[] = CALENDAR_2027,
): CalendarEvent[] {
  const listed = cmsTitles.map(normalizeTitle).filter(Boolean);
  const covered = (event: CalendarEvent) => {
    const names = [event.title, event.short].filter(Boolean).map((n) => normalizeTitle(n!));
    return listed.some((t) => names.some((n) => ` ${t} `.includes(` ${n} `)));
  };
  return events
    .filter((e) => !hasEnded(e, today) && !covered(e))
    .sort((a, b) => {
      const ma = startMonth(a);
      const mb = startMonth(b);
      if (ma !== mb) return ma - mb;
      return (range(a)?.[0] ?? Infinity) - (range(b)?.[0] ?? Infinity);
    });
}
