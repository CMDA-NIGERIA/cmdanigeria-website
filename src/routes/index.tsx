import { createFileRoute, Link } from "@tanstack/react-router";
import { Hero } from "@/components/site/Hero";
import { YearCalendar } from "@/components/site/YearCalendar";
import { ImpactStats } from "@/components/site/ImpactStats";
import { WhoWeAre } from "@/components/site/About";
import { Ministries } from "@/components/site/Ministries";
import { ReasonsToJoin } from "@/components/site/ReasonsToJoin";
import { HomeFaqs } from "@/components/site/Faqs";
import { PageSections } from "@/components/site/PageSections";

import { Reveal, Section, buttonVariants } from "@/components/site/primitives";
import { cn } from "@/lib/utils";
import { fetchChapterCounts, fetchPageBySlug, fetchPageCounters } from "@/sanity/data";

const title = "CMDA Nigeria | Christian Medical and Dental Association";
const description =
  "CMDA Nigeria equips Christian doctors, dentists and medical students for whole-person care — with clinical excellence, compassion and integrity across Nigeria and beyond.";

export const Route = createFileRoute("/")({
  loader: async () => {
    const [chapters, page, counters] = await Promise.all([
      fetchChapterCounts(),
      fetchPageBySlug({ data: "home" }),
      fetchPageCounters(),
    ]);
    return { chapters, page, counters };
  },
  component: Index,
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "NGO",
          name: "Christian Medical and Dental Association of Nigeria",
          alternateName: "CMDA Nigeria",
          description,
          foundingDate: "1972",
          address: { "@type": "PostalAddress", addressCountry: "NG", addressLocality: "Abuja" },
        }),
      },
    ],
  }),
});

function Index() {
  const { chapters, page, counters } = Route.useLoaderData();
  const hasSections = (page?.sections?.length ?? 0) > 0;
  return (
    <>
      <Hero />
      <YearCalendar />
      {hasSections ? (
        <>
          <PageSections sections={page?.sections} counters={counters} />
          <ImpactStats chapters={chapters} />
          <WhoWeAre />
          <Ministries />
          <ReasonsToJoin />
        </>
      ) : (
        <>
          <ImpactStats chapters={chapters} />
          <WhoWeAre />
          <Ministries />
          <ReasonsToJoin />
        </>
      )}
      <HomeFaqs />
      <Section className="relative overflow-hidden bg-primary-deep text-primary-foreground">
        {/* Background image */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-cover bg-center bg-fixed opacity-[0.12]"
          style={{ backgroundImage: "url(/cmda-wholeness-mission-bg.webp)" }}
        />

        <Reveal className="mx-auto max-w-3xl text-center">
          <div className="flex items-center justify-center gap-4">
            <p className="eyebrow text-gold">Get involved</p>
          </div>
          <h2 className="display-2 mt-6 text-balance">Join us in caring for the whole man</h2>
          <p className="lede mt-6 text-primary-foreground/75">
            Become a member and grow through calling, equipping, fellowship and service, or become a
            vision partner and support our missions, outreaches and projects as we establish a
            Christian witness in every community in Nigeria and beyond.
          </p>
          <ul
            className="mt-8 flex flex-wrap justify-center gap-2"
            aria-label="Ways to get involved"
          >
            {["Give", "Pray", "Intern", "Plan", "Sponsor", "Volunteer", "Mentor"].map((way) => (
              <li
                key={way}
                className="rounded-full border border-primary-foreground/25 px-4 py-1.5 text-sm font-semibold text-primary-foreground/90"
              >
                {way}
              </li>
            ))}
          </ul>
          <div className="mt-10 flex flex-wrap justify-center gap-4">
            <Link
              to="/membership"
              className={cn(buttonVariants({ variant: "primary", size: "lg" }))}
            >
              Become a Member
            </Link>
            <Link to="/give" className={cn(buttonVariants({ variant: "gold", size: "lg" }))}>
              Give
            </Link>
            <Link
              to="/what-we-do"
              className={cn(buttonVariants({ variant: "onDark", size: "lg" }))}
            >
              What We Do
            </Link>
          </div>
        </Reveal>
      </Section>
    </>
  );
}
