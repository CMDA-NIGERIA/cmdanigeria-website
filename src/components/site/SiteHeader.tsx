import { Link } from "@tanstack/react-router";
import {
  Menu,
  X,
  ChevronDown,
  ArrowRight,
  CircleHelp,
  Newspaper,
  PenLine,
  PlayCircle,
  Users,
  BookOpen,
  Globe2,
  History,
  Award,
  Stethoscope,
  Heart,
  GraduationCap,
} from "lucide-react";
import { useEffect, useState, useRef } from "react";

import { Button, buttonVariants } from "./primitives";
import { cn } from "@/lib/utils";
import { ORG_TOTALS, formatTotal } from "@/sanity/org-totals";

interface NavItem {
  label: string;
  to: string;
  mega?: {
    intro: string;
    columns: {
      heading: string;
      items: {
        label: string;
        to: string;
        icon: typeof Users;
        /** Shown in place of the icon when the ministry has its own logo. */
        logo?: string;
        desc: string;
      }[];
    }[];
    featured: { title: string; desc: string; to: string; cta: string };
  };
}

const nav: NavItem[] = [
  { label: "Home", to: "/" },
  {
    label: "Who We Are",
    to: "/about",
    mega: {
      intro: "CMDA Nigeria — a fellowship of Christian healthcare professionals since 1972.",
      columns: [
        {
          heading: "About Us",
          items: [
            {
              label: "Our Story",
              to: "/about",
              icon: BookOpen,
              desc: "Who we are and what drives us",
            },
            {
              label: "Our History",
              to: "/about/history",
              icon: History,
              desc: "Five decades of faith and service",
            },
            {
              label: "Leadership",
              to: "/about/leadership",
              icon: Award,
              desc: "Trustees, board, management and student NEC",
            },
          ],
        },
        {
          heading: "Our Arms",
          items: [
            {
              label: "Students' Arm",
              to: "/students-arm",
              icon: Users,
              desc: `${formatTotal(ORG_TOTALS.studentMembers)} student members`,
            },
            {
              label: "Doctors' Arm",
              to: "/doctors-arm",
              icon: Users,
              desc: `${formatTotal(ORG_TOTALS.doctorMembers)} doctors & dentists`,
            },
            {
              label: "Global Network",
              to: "/global-network",
              icon: Globe2,
              desc: `${formatTotal(ORG_TOTALS.globalMembers)} members across 20 countries`,
            },
          ],
        },
      ],
      featured: {
        title: "CMDA Nigeria",
        desc: "Founded in 1972, we are a network of Christian medical and dental practitioners registered with the Medical and Dental Council of Nigeria.",
        to: "/about",
        cta: "Read Our Story",
      },
    },
  },
  { label: "What We Do", to: "/what-we-do" },
  {
    label: "Ministries",
    to: "/ministries",
    mega: {
      intro: "Six specialised ministries sharpening different edges of our calling.",
      columns: [
        {
          heading: "Our Ministries",
          items: [
            {
              label: "IMM",
              to: "/ministries/imm",
              icon: Stethoscope,
              logo: "/logos/menu/imm.webp",
              desc: "Mobilising doctors and students for medical missions",
            },
            {
              label: "Wholeness Missions Outreach",
              to: "/ministries/wholeness-missions",
              icon: Heart,
              logo: "/logos/menu/wholeness-missions-outreach.webp",
              desc: "Health, healing and support to communities",
            },
            {
              label: "IfEHL",
              to: "/ministries/ifehl",
              icon: Award,
              logo: "/logos/menu/ifehl.webp",
              desc: "Leadership training for healthcare professionals",
            },
            {
              label: "Starting Strong",
              to: "/ministries/starting-strong",
              icon: GraduationCap,
              logo: "/logos/menu/starting-strong.webp",
              desc: "Mentorship and career support for young doctors",
            },
            {
              label: "EXCEL",
              to: "/ministries/excel",
              icon: BookOpen,
              logo: "/logos/menu/excel.webp",
              desc: "Academic and professional development",
            },
            {
              label: "Lady Doctors & Students",
              to: "/ministries/the-lady-doctor",
              icon: Users,
              desc: "Empowering godly women in healthcare",
            },
          ],
        },
      ],
      featured: {
        title: "All Ministries",
        desc: "Explore every CMDA Nigeria ministry — their stories, programmes and how to get involved.",
        to: "/ministries",
        cta: "View Ministries",
      },
    },
  },
  { label: "Impact", to: "/impact" },
  { label: "Publications", to: "/publications" },
  { label: "News", to: "/news" },
  {
    label: "Resources",
    to: "/media-resources",
    mega: {
      intro: "Reading, videos and health news from CMDA Nigeria.",
      columns: [
        {
          heading: "Resources",
          items: [
            {
              label: "Media",
              to: "/media-resources",
              icon: PlayCircle,
              desc: "Videos, webinars and training resources",
            },
            {
              label: "Our Blog",
              to: "/blog",
              icon: PenLine,
              desc: "The Prescription newsletter and member articles",
            },
            {
              label: "Newsroom",
              to: "/newsroom",
              icon: Newspaper,
              desc: "Health stories in the press",
            },
            {
              label: "FAQs",
              to: "/faqs",
              icon: CircleHelp,
              desc: "Answers to common questions",
            },
          ],
        },
      ],
      featured: {
        title: "Media & Resources",
        desc: "From webinars to podcasts to devotionals — resources to equip every member for faith and practice.",
        to: "/media-resources",
        cta: "View Resources",
      },
    },
  },
  { label: "Events", to: "/events" },
  { label: "Contact", to: "/contact" },
];

export function SiteHeader({ transparent = false }: { transparent?: boolean }) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [openMega, setOpenMega] = useState<string | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // While the mobile menu is open, keep the page behind it still so swipes
  // scroll the menu itself.
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  const solid = scrolled || !transparent;

  const handleMegaEnter = (to: string) => {
    clearTimeout(timeoutRef.current);
    setOpenMega(to);
  };

  const handleMegaLeave = () => {
    timeoutRef.current = setTimeout(() => setOpenMega(null), 120);
  };

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition-all duration-500",
        solid ? "border-b border-border bg-background" : "border-b border-transparent",
      )}
    >
      {/* Upper header: logo and the two calls to action */}
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-6 px-6 lg:px-10">
        <Link to="/" className="flex items-center" aria-label="CMDA Nigeria home">
          <img
            src="/LOGO.png"
            alt="CMDA Nigeria logo"
            width={140}
            height={40}
            className="h-12 w-auto object-contain"
          />
        </Link>

        <div className="flex items-center gap-3">
          <div className="hidden items-center gap-3 sm:flex">
            <Link
              to="/membership"
              className={cn(
                buttonVariants({ variant: solid ? "outline" : "onDark", size: "sm" }),
                "border-cmda-green text-cmda-green hover:bg-cmda-green hover:text-white",
              )}
            >
              Become a Member
            </Link>
            <Link to="/give" className={cn(buttonVariants({ variant: "gold", size: "sm" }))}>
              Give
            </Link>
          </div>

          <Button
            variant={solid ? "ghost" : "onDark"}
            size="sm"
            className="xl:hidden"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X /> : <Menu />}
          </Button>
        </div>
      </div>

      {/* Lower header: main navigation */}
      <div className="hidden h-12 bg-primary text-primary-foreground xl:block">
        <nav
          className="relative mx-auto flex h-full w-full max-w-7xl items-center justify-center gap-8 px-6 lg:px-10"
          aria-label="Main"
        >
          {nav.map((item) =>
            item.mega ? (
              <div
                key={item.to}
                className="flex h-full items-center"
                onMouseEnter={() => handleMegaEnter(item.to)}
                onMouseLeave={handleMegaLeave}
              >
                <Link
                  to={item.to}
                  activeOptions={{ exact: false }}
                  activeProps={{
                    className:
                      "opacity-100 underline decoration-white decoration-2 underline-offset-8",
                  }}
                  className={cn(
                    "flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-primary-foreground transition-opacity hover:opacity-80",
                  )}
                >
                  {item.label}
                  <ChevronDown
                    className={cn(
                      "size-3 transition-transform",
                      openMega === item.to && "rotate-180",
                    )}
                    aria-hidden="true"
                  />
                </Link>

                {openMega === item.to && (
                  <div
                    className={cn(
                      "absolute left-1/2 top-full z-50 -translate-x-1/2 border border-border bg-background shadow-elegant",
                      "w-[760px] max-w-[calc(100vw-2rem)]",
                      // Logos need more room than icons.
                      item.mega.columns.some((col) => col.items.some((entry) => entry.logo)) &&
                        "xl:w-[900px]",
                    )}
                  >
                    <div
                      className={cn(
                        "grid gap-0",
                        item.mega.columns.length === 1
                          ? "grid-cols-[1fr_auto]"
                          : "grid-cols-[1fr_1fr_auto]",
                      )}
                    >
                      {/* Columns */}
                      {item.mega.columns.map((col) => (
                        <div key={col.heading} className="p-6">
                          <p className="eyebrow text-cmda-green mb-4">{col.heading}</p>
                          <div
                            className={cn(
                              "gap-1",
                              col.items.length > 4 ? "grid grid-cols-2" : "space-y-1",
                            )}
                          >
                            {col.items.map((child) => (
                              <Link
                                key={child.to}
                                to={child.to}
                                activeOptions={{ exact: child.to === "/about" }}
                                activeProps={{ className: "bg-accent text-primary" }}
                                className="group flex items-start gap-3 rounded-sm px-3 py-2.5 transition-colors hover:bg-accent"
                                onClick={() => setOpenMega(null)}
                              >
                                {child.logo ? (
                                  <span className="flex h-11 w-[4.5rem] shrink-0 items-center justify-center border border-border bg-white p-1.5">
                                    <img
                                      src={child.logo}
                                      alt=""
                                      className="max-h-full max-w-full object-contain"
                                    />
                                  </span>
                                ) : (
                                  <span
                                    className={cn(
                                      "flex shrink-0 items-center justify-center border border-border text-cmda-green transition-colors group-hover:border-cmda-green group-hover:bg-cmda-green group-hover:text-white",
                                      col.items.some((entry) => entry.logo)
                                        ? "h-11 w-[4.5rem]"
                                        : "mt-0.5 size-8",
                                    )}
                                  >
                                    <child.icon
                                      className={
                                        col.items.some((entry) => entry.logo) ? "size-5" : "size-4"
                                      }
                                      aria-hidden="true"
                                    />
                                  </span>
                                )}
                                <div className="min-w-0">
                                  <span className="block text-sm font-semibold text-foreground">
                                    {child.label}
                                  </span>
                                  <span className="mt-0.5 block text-xs text-muted-foreground">
                                    {child.desc}
                                  </span>
                                </div>
                              </Link>
                            ))}
                          </div>
                        </div>
                      ))}

                      {/* Featured */}
                      <div className="w-[230px] border-l border-border bg-muted p-6">
                        <p className="eyebrow text-cmda-green mb-3">{item.mega.featured.title}</p>
                        <p className="text-xs leading-relaxed text-muted-foreground">
                          {item.mega.featured.desc}
                        </p>
                        <Link
                          to={item.mega.featured.to}
                          className={cn(
                            buttonVariants({ variant: "primary", size: "sm" }),
                            "mt-5 w-full whitespace-nowrap bg-cmda-green hover:bg-cmda-green-deep",
                          )}
                          onClick={() => setOpenMega(null)}
                        >
                          {item.mega.featured.cta}
                          <ArrowRight className="size-4" aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <Link
                key={item.to}
                to={item.to}
                activeOptions={{ exact: item.to === "/" }}
                activeProps={{
                  className:
                    "opacity-100 underline decoration-white decoration-2 underline-offset-8",
                }}
                className={cn(
                  "text-xs font-semibold uppercase tracking-wide text-primary-foreground transition-opacity hover:opacity-80",
                )}
              >
                {item.label}
              </Link>
            ),
          )}
        </nav>
      </div>

      {open && (
        <div className="max-h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain border-t border-border bg-background px-6 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] xl:hidden">
          <nav className="flex flex-col gap-4" aria-label="Mobile">
            {nav.map((item) =>
              item.mega ? (
                <div key={item.to}>
                  <Link
                    to={item.to}
                    onClick={() => setOpen(false)}
                    className="text-sm font-semibold text-foreground"
                  >
                    {item.label}
                  </Link>
                  <div className="mt-2 flex flex-col gap-2 pl-4">
                    {item.mega.columns.map((col) =>
                      col.items.map((child) => (
                        <Link
                          key={child.to}
                          to={child.to}
                          onClick={() => setOpen(false)}
                          className="text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                        >
                          {child.label}
                        </Link>
                      )),
                    )}
                  </div>
                </div>
              ) : (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setOpen(false)}
                  className="font-display text-base font-semibold text-foreground"
                >
                  {item.label}
                </Link>
              ),
            )}
          </nav>
          <div className="mt-6 flex flex-col gap-3">
            <Link
              to="/membership"
              onClick={() => setOpen(false)}
              className={cn(
                buttonVariants({ variant: "outline" }),
                "border-cmda-green text-cmda-green hover:bg-cmda-green hover:text-white",
              )}
            >
              Become a Member
            </Link>
            <Link
              to="/give"
              onClick={() => setOpen(false)}
              className={cn(buttonVariants({ variant: "gold" }))}
            >
              Give
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
