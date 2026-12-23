import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { buttonVariants } from "./primitives";
import { cn } from "@/lib/utils";
import { ORG_TOTALS, formatTotal } from "@/sanity/org-totals";

const heroImages = [
  "/Hero Scrolling image/DSC_0378.webp",
  "/Hero Scrolling image/DSC_0021.webp",
  "/Hero Scrolling image/DSC_0402.webp",
  "/Hero Scrolling image/DSC_0823.webp",
  "/Hero Scrolling image/DSC_0680.webp",
  "/Hero Scrolling image/DSC_0993.webp",
  "/Hero Scrolling image/DSC_0652.webp",
  "/Hero Scrolling image/DSC_0835.webp",
  "/Hero Scrolling image/DSC_0551.webp",
  "/Hero Scrolling image/IMG-10.webp",
  "/Hero Scrolling image/IMG-12.webp",
  "/Hero Scrolling image/IMG-13.webp",
  "/Hero Scrolling image/JNC (31 of 46).webp",
  "/Hero Scrolling image/JNC (15 of 20).webp",
  "/Hero Scrolling image/IMG_6469.webp",
  "/Hero Scrolling image/IMG-8.webp",
  "/Hero Scrolling image/JNC (6 of 46).webp",
  "/Hero Scrolling image/JNC (33 of 35).webp",
  "/Hero Scrolling image/JNC (32 of 47).webp",
  "/Hero Scrolling image/JNC PICS (24 of 91).webp",
  "/Hero Scrolling image/jnc p sesssion_58.webp",
  "/Hero Scrolling image/_MG_1170.webp",
];

const columns = [
  {
    speed: 52,
    direction: "up" as const,
    offset: "mt-0",
    images: heroImages.slice(0, 8),
  },
  {
    speed: 38,
    direction: "down" as const,
    offset: "mt-[-4rem]",
    images: heroImages.slice(8, 16),
  },
  {
    speed: 64,
    direction: "up" as const,
    offset: "mt-[-8rem]",
    images: heroImages.slice(16, 23),
  },
];

const sliderImages = [
  "/Additional Hero/bg-3.webp",
  "/Additional Hero/bg-4.webp",
  "/Additional Hero/JNC (15 of 20).webp",
  "/Additional Hero/JNC (2 of 20).webp",
  "/Additional Hero/JNC (33 of 35).webp",
  "/Additional Hero/JNC (34 of 35).webp",
  "/Additional Hero/JNC (35 of 35).webp",
  "/Additional Hero/JNC (6 of 46).webp",
];

const rotating = [
  { text: "Welcome To CMDA Nigeria", highlight: ["CMDA Nigeria"] },
  { text: "Caring For The Whole Man, Spirit Soul And Body", highlight: ["Whole Man"] },
  { text: "Competence, Character And Compassion", highlight: ["Compassion"] },
];

const marks = [
  { value: "1972", label: "Founded" },
  { value: "36+FCT", label: "States reached" },
  { value: formatTotal(ORG_TOTALS.totalMembers), label: "Members" },
  { value: formatTotal(ORG_TOTALS.globalMembers), label: "Global network" },
];

function useMarquee(direction: "up" | "down", speed: number) {
  const trackRef = useRef<HTMLDivElement>(null);
  const offsetRef = useRef(0);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;

    let raf: number;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      const halfHeight = el.scrollHeight / 2;
      if (halfHeight === 0) {
        raf = requestAnimationFrame(tick);
        return;
      }

      const pxPerSec = halfHeight / speed;
      offsetRef.current += pxPerSec * dt;

      if (offsetRef.current >= halfHeight) {
        offsetRef.current -= halfHeight;
      }

      const y = direction === "up" ? -offsetRef.current : -(halfHeight - offsetRef.current);
      el.style.transform = `translate3d(0, ${y}px, 0)`;

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [direction, speed]);

  return trackRef;
}

function HeroSlider() {
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrent((c) => (c + 1) % sliderImages.length);
    }, 4000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="absolute inset-0 z-0 overflow-hidden">
      {sliderImages.map((src, i) => (
        <img
          key={src}
          src={src}
          alt=""
          aria-hidden={i !== current}
          className={cn(
            "absolute inset-0 h-full w-full object-cover",
            "transition-opacity duration-[1500ms] ease-in-out",
            i === current ? "opacity-100 animate-ken-burns" : "opacity-0",
          )}
          loading={i === 0 ? "eager" : "lazy"}
        />
      ))}
      {/* Dark overlay on top of slider */}
      <div className="absolute inset-0 bg-primary-deep/80" />
    </div>
  );
}

function MarqueeColumn({ col, ci }: { col: (typeof columns)[number]; ci: number }) {
  const trackRef = useMarquee(col.direction, col.speed);

  return (
    <div className={cn("relative overflow-hidden", col.offset)}>
      <div ref={trackRef} className={cn("flex flex-col gap-3 sm:gap-4")}>
        {[...col.images, ...col.images].map((src, i) => (
          <figure
            key={`${ci}-${i}`}
            className="relative shrink-0 overflow-hidden border border-border/70 bg-card"
          >
            <img
              src={src}
              alt=""
              aria-hidden={i >= col.images.length}
              loading={ci === 0 && i === 0 ? "eager" : "lazy"}
              className="aspect-3/4 size-full object-cover"
            />
            <span
              aria-hidden="true"
              className="absolute inset-0 bg-primary-deep/10 mix-blend-multiply"
            />
          </figure>
        ))}
      </div>
    </div>
  );
}

export function Hero() {
  const [mounted, setMounted] = useState(false);
  const [word, setWord] = useState(0);

  useEffect(() => {
    setMounted(true);
    const timer = setInterval(() => setWord((w) => (w + 1) % rotating.length), 3600);
    return () => clearInterval(timer);
  }, []);

  return (
    <section className="paper relative overflow-x-hidden border-b border-border">
      {/* Background image slider */}
      <HeroSlider />

      <div className="relative mx-auto grid w-full max-w-7xl grid-cols-1 gap-14 px-6 pt-32 pb-20 lg:grid-cols-[1.02fr_0.98fr] lg:gap-8 lg:px-10 lg:pt-40 lg:pb-28">
        {/* ---------- Editorial column ---------- */}
        <div className="relative z-10 flex flex-col justify-center">
          <div className="flex items-center gap-4">
            <p className="eyebrow text-gold">
              Christian Medical and Dental Association of Nigeria (CMDA Nigeria)
            </p>
          </div>

          <h1 className="display-1 mt-8 text-balance text-white">
            <span className="block min-h-[2.8em] overflow-hidden">
              <span key={word} className={cn("block", mounted && "animate-slide-up")}>
                {rotating[word].text.split(/(\s+)/).map((token, i) => {
                  const clean = token.trim().replace(/[,.]/g, "").toLowerCase();
                  const isHighlight = rotating[word].highlight.some((h) =>
                    h.toLowerCase().split(/\s+/).includes(clean),
                  );
                  return isHighlight ? (
                    <span key={i} className="text-gold whitespace-nowrap">
                      {token}
                    </span>
                  ) : (
                    <span key={i}>{token}</span>
                  );
                })}
              </span>
            </span>
          </h1>

          <p className="lede mt-8 max-w-lg text-white/70">
            For over five decades CMDA Nigeria has equipped Christian doctors, dentists and students
            to practise with clinical excellence, Christ-like compassion and unwavering integrity —
            in teaching hospitals, rural clinics and mission fields across the nation.
          </p>

          <div className="mt-10 flex flex-wrap gap-4">
            <Link
              to="/membership"
              className={cn(buttonVariants({ variant: "editorial", size: "lg" }))}
            >
              Become a Member
            </Link>
            <Link
              to="/give"
              className={cn(buttonVariants({ variant: "editorialGold", size: "lg" }), "text-white")}
            >
              Support the Vision
            </Link>
          </div>

          {/* Credential ledger */}
          <dl className="mt-14 grid max-w-xl grid-cols-2 border-t border-white/20 sm:grid-cols-4">
            {marks.map((m) => (
              <div key={m.label} className="border-b border-white/20 py-5 pr-4 sm:border-b-0">
                <dt className="font-display text-xl font-extrabold tracking-tight text-gold sm:text-2xl">
                  {m.value}
                </dt>
                <dd className="eyebrow mt-2 text-[0.62rem] text-white/60">{m.label}</dd>
              </div>
            ))}
          </dl>
        </div>

        {/* ---------- Moving collage ---------- */}
        <div className="relative -mx-6 z-10 h-[26rem] overflow-hidden sm:h-[34rem] lg:mx-0 lg:h-[42rem]">
          <div className="grid h-full grid-cols-3 gap-3 sm:gap-4">
            {mounted && columns.map((col, ci) => <MarqueeColumn key={ci} col={col} ci={ci} />)}
          </div>

          {/* Feathered edges so the motion dissolves rather than clipping */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-linear-to-b from-primary-deep to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-linear-to-t from-primary-deep to-transparent"
          />

          {/* Floating editorial caption plate */}
          <div className="absolute right-4 bottom-6 z-10 max-w-[16rem] border border-gold/70 bg-card p-5 shadow-elegant sm:bottom-10">
            <p className="eyebrow text-gold-foreground">Since 1972</p>
            <p className="mt-3 font-display text-sm leading-snug font-semibold text-foreground">
              A nationwide fellowship of healthcare professionals serving Christ through medicine.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
