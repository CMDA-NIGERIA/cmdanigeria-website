import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  CalendarClock,
  CornerDownRight,
  GraduationCap,
  Landmark,
  MapPin,
  Mountain,
  Stethoscope,
  Users,
} from "lucide-react";
import { useEffect, useId, useMemo, useState, type ComponentType } from "react";

import {
  CALENDAR_2027,
  CALENDAR_YEAR,
  CATEGORY_LABELS,
  MONTH_NAMES,
  daysInMonthFor,
  defaultMonth,
  eventsInMonth,
  formatRange,
  formatWeekdays,
  monthCounts,
  monthGrid,
  type CalendarCategory,
  type CalendarEvent,
} from "./calendar-2027";
import { Reveal, Section, SectionHead, buttonVariants } from "./primitives";
import { cn } from "@/lib/utils";

const CATEGORY_ICONS: Record<CalendarCategory, ComponentType<{ className?: string }>> = {
  governance: Landmark,
  leadership: GraduationCap,
  conference: Users,
  missions: Stethoscope,
  retreat: Mountain,
};

const CATEGORY_ACCENTS: Record<CalendarCategory, string> = {
  governance: "bg-primary-deep",
  leadership: "bg-cmda-green",
  conference: "bg-primary",
  missions: "bg-gold",
  retreat: "bg-cmda-green-light",
};

const WEEK_LETTERS = ["S", "M", "T", "W", "T", "F", "S"];

export function YearCalendar() {
  const counts = useMemo(() => monthCounts(), []);
  const firstMonth = counts.findIndex((c) => c > 0);
  // Start on the first event month so server and client render the same,
  // then move to the next upcoming month once mounted.
  const [month, setMonth] = useState(firstMonth);
  const [hovered, setHovered] = useState<string | null>(null);
  const panelId = useId();

  useEffect(() => {
    setMonth(defaultMonth(new Date()));
  }, []);

  const entries = useMemo(() => eventsInMonth(month), [month]);
  const total = CALENDAR_2027.length;

  return (
    <Section id="calendar-2027" className="relative overflow-hidden bg-muted/40">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-6 top-6 select-none font-display text-[9rem] font-extrabold leading-none text-primary/[0.05] md:text-[14rem]"
      >
        {CALENDAR_YEAR}
      </div>

      <SectionHead
        eyebrow={`${CALENDAR_YEAR} Calendar`}
        title="Events & programmes for the year ahead"
        intro={`${total} gatherings across conferences, leadership training and medical missions. Choose a month to see what's planned.`}
        action={
          <Link
            to="/events"
            className={cn(buttonVariants({ variant: "outline" }), "bg-background")}
          >
            All events
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        }
      />

      {/* Month strip */}
      <Reveal delay={80} className="relative mt-14">
        <div
          role="tablist"
          aria-label={`${CALENDAR_YEAR} months`}
          className="grid grid-cols-6 gap-2 lg:grid-cols-12"
        >
          {MONTH_NAMES.map((name, i) => {
            const count = counts[i] ?? 0;
            const active = i === month;
            const empty = count === 0;
            return (
              <button
                key={name}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls={panelId}
                disabled={empty}
                onClick={() => setMonth(i)}
                className={cn(
                  "group flex flex-col items-center gap-1.5 rounded-lg border px-2 py-3 text-center transition-all",
                  active
                    ? "border-primary bg-primary text-primary-foreground shadow-lg shadow-primary/20"
                    : empty
                      ? "cursor-not-allowed border-transparent text-muted-foreground/50"
                      : "border-border bg-background text-foreground hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md",
                )}
              >
                <span className="text-xs font-semibold uppercase tracking-wider">
                  {name.slice(0, 3)}
                </span>
                <span className="flex h-2 items-center gap-1" aria-hidden="true">
                  {Array.from({ length: count }, (_, k) => (
                    <span
                      key={k}
                      className={cn(
                        "size-1.5 rounded-full",
                        active ? "bg-gold" : "bg-primary/60 group-hover:bg-primary",
                      )}
                    />
                  ))}
                </span>
                <span className="sr-only">
                  {empty ? "no events" : `${count} event${count === 1 ? "" : "s"}`}
                </span>
              </button>
            );
          })}
        </div>
      </Reveal>

      {/* Month panel */}
      <div
        id={panelId}
        role="tabpanel"
        aria-label={`${MONTH_NAMES[month]} ${CALENDAR_YEAR}`}
        className="relative mt-8 grid gap-6 lg:grid-cols-[320px_1fr]"
      >
        <MonthCard month={month} entries={entries.map((e) => e.event)} hovered={hovered} />

        <div className="flex flex-col gap-3">
          {entries.map(({ event, continued }) => (
            <EventCard
              key={`${month}-${event.id}`}
              event={event}
              continued={continued}
              active={hovered === event.id}
              onHover={setHovered}
            />
          ))}
        </div>
      </div>

      <p className="relative mt-10 text-sm text-muted-foreground">
        Only months with scheduled events are shown. More dates will be added as they are confirmed.
      </p>
    </Section>
  );
}

function MonthCard({
  month,
  entries,
  hovered,
}: {
  month: number;
  entries: CalendarEvent[];
  hovered: string | null;
}) {
  const cells = monthGrid(month);
  const dayInfo = new Map<number, { confirmed: boolean; ids: string[] }>();
  for (const event of entries) {
    for (const d of daysInMonthFor(event, month)) {
      const info = dayInfo.get(d) ?? { confirmed: false, ids: [] };
      info.confirmed ||= !event.pending;
      info.ids.push(event.id);
      dayInfo.set(d, info);
    }
  }

  return (
    <div className="h-fit rounded-2xl border border-border bg-background p-6 shadow-sm">
      <div className="flex items-baseline justify-between">
        <p className="font-display text-2xl font-extrabold tracking-tight text-foreground">
          {MONTH_NAMES[month]}
        </p>
        <p className="text-sm font-semibold text-muted-foreground">{CALENDAR_YEAR}</p>
      </div>

      <div className="mt-5 grid grid-cols-7 gap-1 text-center" aria-hidden="true">
        {WEEK_LETTERS.map((w, i) => (
          <span key={i} className="pb-2 text-[11px] font-semibold text-muted-foreground">
            {w}
          </span>
        ))}
        {cells.map((day, i) => {
          if (day === null) return <span key={i} />;
          const info = dayInfo.get(day);
          const lit = info && hovered && info.ids.includes(hovered);
          return (
            <span
              key={i}
              className={cn(
                "flex aspect-square items-center justify-center rounded-md text-sm tabular-nums transition-all",
                !info && "text-foreground/70",
                info?.confirmed && "bg-primary font-semibold text-primary-foreground",
                info &&
                  !info.confirmed &&
                  "border border-dashed border-gold bg-gold/15 font-semibold text-foreground",
                lit && "scale-110 ring-2 ring-gold ring-offset-2 ring-offset-background",
              )}
            >
              {day}
            </span>
          );
        })}
      </div>

      <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 border-t border-border pt-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-2">
          <span className="size-3 rounded-sm bg-primary" aria-hidden="true" />
          Event days
        </span>
        <span className="flex items-center gap-2">
          <span
            className="size-3 rounded-sm border border-dashed border-gold bg-gold/15"
            aria-hidden="true"
          />
          Pending confirmation
        </span>
      </div>
    </div>
  );
}

function EventCard({
  event,
  continued,
  active,
  onHover,
}: {
  event: CalendarEvent;
  continued: boolean;
  active: boolean;
  onHover: (id: string | null) => void;
}) {
  const Icon = CATEGORY_ICONS[event.category];
  const weekdays = formatWeekdays(event);
  const tbc = !event.start;
  const startedIn = event.start ? MONTH_NAMES[Number(event.start.slice(5, 7)) - 1] : "";

  return (
    <article
      onMouseEnter={() => onHover(event.id)}
      onMouseLeave={() => onHover(null)}
      onFocus={() => onHover(event.id)}
      onBlur={() => onHover(null)}
      tabIndex={0}
      className={cn(
        "group relative flex gap-5 overflow-hidden rounded-2xl border bg-background p-5 transition-all outline-none sm:p-6",
        active ? "border-primary/40 shadow-lg" : "border-border shadow-sm",
        "focus-visible:ring-2 focus-visible:ring-primary",
        continued && "bg-background/70",
      )}
    >
      <span
        aria-hidden="true"
        className={cn("absolute inset-y-0 left-0 w-1", CATEGORY_ACCENTS[event.category])}
      />

      <div className="flex w-24 shrink-0 flex-col justify-center border-r border-border pr-4 sm:w-36 sm:pr-5">
        {tbc ? (
          <CalendarClock className="size-7 text-gold" aria-hidden="true" />
        ) : (
          <p className="font-display text-xl font-extrabold leading-tight tracking-tight text-foreground sm:text-2xl">
            {formatRange(event)}
          </p>
        )}
        <p className="mt-1 text-xs text-muted-foreground">
          {tbc ? "Date to be confirmed" : weekdays}
        </p>
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <Icon className="size-3.5" aria-hidden="true" />
            {CATEGORY_LABELS[event.category]}
          </span>
          {event.pending ? (
            <Badge className="border-gold/50 bg-gold/15 text-gold-foreground">
              Pending confirmation
            </Badge>
          ) : null}
          {tbc ? (
            <Badge className="border-gold/50 bg-gold/15 text-gold-foreground">Date TBC</Badge>
          ) : null}
        </div>

        <h3 className="mt-2 font-display text-lg font-bold leading-snug tracking-tight text-foreground sm:text-xl">
          {event.title}
          {event.short ? (
            <span className="ml-2 align-middle text-sm font-semibold text-primary">
              {event.short}
            </span>
          ) : null}
        </h3>

        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm text-muted-foreground">
          {event.location ? (
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="size-4 text-cmda-green" aria-hidden="true" />
              {event.location}
            </span>
          ) : null}
          {continued ? (
            <span className="inline-flex items-center gap-1.5">
              <CornerDownRight className="size-4" aria-hidden="true" />
              Continues from {startedIn}
            </span>
          ) : null}
        </div>
      </div>
    </article>
  );
}

function Badge({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
        className,
      )}
    >
      {children}
    </span>
  );
}
