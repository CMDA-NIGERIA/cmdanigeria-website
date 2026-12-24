import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

import {
  CALENDAR_2027,
  CALENDAR_YEAR,
  CATEGORY_LABELS,
  MONTH_NAMES,
  daysInMonthFor,
  eventsInMonth,
  formatRange,
  monthGrid,
  type CalendarCategory,
  type CalendarEvent,
} from "./calendar-2027";
import { Reveal, Section, buttonVariants } from "./primitives";
import { cn } from "@/lib/utils";

const CATEGORY_STYLES: Record<CalendarCategory, { fill: string; text: string; color: string }> = {
  governance: {
    fill: "bg-primary-deep",
    text: "text-primary-foreground",
    color: "var(--primary-deep)",
  },
  leadership: {
    fill: "bg-cmda-green",
    text: "text-primary-foreground",
    color: "var(--cmda-green)",
  },
  conference: { fill: "bg-primary", text: "text-primary-foreground", color: "var(--primary)" },
  missions: { fill: "bg-gold", text: "text-gold-foreground", color: "var(--gold)" },
  retreat: {
    fill: "bg-muted-foreground",
    text: "text-primary-foreground",
    color: "var(--muted-foreground)",
  },
};

const CATEGORIES = Object.keys(CATEGORY_LABELS) as CalendarCategory[];
const WEEK_LETTERS = ["S", "M", "T", "W", "T", "F", "S"];

/** Months with nothing planned are left off the sheet. */
const ACTIVE_MONTHS = MONTH_NAMES.map((name, month) => ({ name, month })).filter(
  ({ month }) => eventsInMonth(month).length > 0,
);

/** The whole year on one landscape sheet: a title panel, then each month with events. */
export function YearCalendar() {
  return (
    <Section id="calendar-2027" className="bg-muted/40 py-12 md:py-14 lg:py-6">
      <Reveal className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border shadow-sm md:grid-cols-3 lg:grid-cols-5">
        <div className="col-span-2 flex flex-col bg-primary-deep p-5 text-primary-foreground md:col-span-3 lg:col-span-1">
          <p className="font-display text-5xl leading-none font-extrabold text-gold">
            {CALENDAR_YEAR}
          </p>
          <h2 className="mt-3 font-display text-lg leading-snug font-bold">
            Calendar of events &amp; programmes
          </h2>
          <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-primary-foreground/85 lg:flex-col">
            {CATEGORIES.map((category) => (
              <li key={category} className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className={cn(
                    "size-2.5 rounded-sm ring-1 ring-white/50",
                    CATEGORY_STYLES[category].fill,
                  )}
                />
                {CATEGORY_LABELS[category]}
              </li>
            ))}
          </ul>
          <Link
            to="/events"
            className={cn(
              buttonVariants({ variant: "gold", size: "sm" }),
              "mt-5 self-start lg:mt-auto",
            )}
          >
            All events
            <ArrowRight aria-hidden="true" />
          </Link>
        </div>

        {ACTIVE_MONTHS.map(({ name, month }) => (
          <MonthCell key={name} name={name} month={month} />
        ))}
      </Reveal>
    </Section>
  );
}

function MonthCell({ name, month }: { name: string; month: number }) {
  const entries = eventsInMonth(month);
  // Events that began earlier still colour their days, but are listed once,
  // under the month they start in.
  const starting = entries.filter((entry) => !entry.continued).map((entry) => entry.event);

  const byDay = new Map<number, CalendarEvent[]>();
  for (const { event } of entries) {
    for (const day of daysInMonthFor(event, month)) {
      byDay.set(day, [...(byDay.get(day) ?? []), event]);
    }
  }

  return (
    <div
      className={cn(
        "bg-background p-3",
        // An odd number of months would leave a gap in the two-column phone layout.
        ACTIVE_MONTHS.length % 2 === 1 && "last:col-span-2 md:last:col-span-1",
      )}
    >
      <h3 className="font-display text-sm font-bold text-primary">{name}</h3>

      <div
        className="mt-1.5 grid grid-cols-7 gap-px text-center text-[11px] leading-4 tabular-nums"
        aria-hidden="true"
      >
        {WEEK_LETTERS.map((letter, i) => (
          <span key={i} className="font-semibold text-muted-foreground">
            {letter}
          </span>
        ))}
        {monthGrid(month).map((day, i) =>
          day === null ? <span key={i} /> : <Day key={i} day={day} events={byDay.get(day) ?? []} />,
        )}
      </div>

      {starting.length > 0 ? (
        <ul className="mt-2 space-y-1.5 border-t border-border pt-2">
          {starting.map((event) => (
            <li key={event.id} className="flex gap-1.5 text-[11px] leading-snug">
              <span
                aria-hidden="true"
                className={cn(
                  "mt-0.5 w-1 shrink-0 self-stretch rounded-full",
                  CATEGORY_STYLES[event.category].fill,
                )}
              />
              <div className="min-w-0">
                <p className="font-bold text-foreground">
                  {event.start ? formatRange(event) : "Date TBC"}
                </p>
                <p className="text-foreground/85">{event.title}</p>
                {event.location || event.pending ? (
                  <p className="text-muted-foreground">
                    {event.location}
                    {event.pending ? " (pending)" : null}
                  </p>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function Day({ day, events }: { day: number; events: CalendarEvent[] }) {
  const categories = [...new Set(events.map((event) => event.category))];
  const [first, second] = categories;
  if (!first) return <span className="text-foreground/70">{day}</span>;
  return (
    <span
      className={cn(
        "rounded-[3px] font-semibold",
        CATEGORY_STYLES[first].fill,
        CATEGORY_STYLES[first].text,
      )}
      // Two kinds of event on one day: underline with the second colour.
      style={second ? { boxShadow: `inset 0 -3px 0 ${CATEGORY_STYLES[second].color}` } : undefined}
    >
      {day}
    </span>
  );
}
