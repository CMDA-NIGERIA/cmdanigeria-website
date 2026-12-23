import { createFileRoute, Link } from "@tanstack/react-router";
import { CmsPage } from "@/components/site/CmsPage";
import { Reveal, Section, SectionHead, buttonVariants } from "@/components/site/primitives";
import { ArmAnnouncements, ArmZones } from "@/components/site/org/arm-sections";
import { PhotoGallery } from "@/components/site/PhotoGallery";
import { STUDENT_GALLERY } from "@/components/site/gallery-data";
import {
  NATIONAL_EXECUTIVE_POSITIONS,
  matchExecutives,
} from "@/components/site/org/executive-positions";
import { ExecutiveBlock } from "@/components/site/org/executives";
import { fetchArmOverview, fetchArmStats, fetchPageBySlug } from "@/sanity/data";
import { ORG_TOTALS, formatTotal, liveCount } from "@/sanity/org-totals";
import { cn } from "@/lib/utils";
import { BookOpen, Globe, GraduationCap, Heart, Newspaper, Stethoscope, Users } from "lucide-react";

const title = "Students' Arm | CMDA Nigeria";
const description =
  "The student fellowship of CMDA Nigeria — equipping medical and dental students for faith, excellence and service since 1981.";

export const Route = createFileRoute("/students-arm")({
  loader: async () => ({
    page: await fetchPageBySlug({ data: "students-arm" }),
    data: await fetchArmOverview({ data: "students" }),
    stats: await fetchArmStats({ data: "students" }),
  }),
  component: StudentsArmPage,
  head: ({ loaderData }) => ({
    meta: [
      { title: loaderData?.page?.seoTitle || title },
      { name: "description", content: loaderData?.page?.seoDescription || description },
      { property: "og:title", content: loaderData?.page?.seoTitle || title },
      { property: "og:description", content: loaderData?.page?.seoDescription || description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

const highlights = [
  {
    icon: BookOpen,
    title: "Academic Excellence",
    desc: "We believe that academic and professional excellence glorifies God. Our programmes help students achieve their best in medical and dental training.",
  },
  {
    icon: Heart,
    title: "Spiritual Growth",
    desc: "Through fellowship meetings, Bible studies, prayer groups and retreats, students deepen their relationship with Christ and learn to integrate faith into practice.",
  },
  {
    icon: Users,
    title: "Community & Mentorship",
    desc: "Senior students and faculty mentors guide younger members, creating a culture of accountability, encouragement and lifelong professional relationships.",
  },
  {
    icon: Stethoscope,
    title: "Clinical Exposure",
    desc: "Hospital evangelism, community health outreaches and rural missions give students hands-on experience in compassionate, whole-person care.",
  },
  {
    icon: GraduationCap,
    title: "Leadership Development",
    desc: "From chapter executives to national coordinators, students learn to lead with integrity, serve with humility and organise with excellence.",
  },
  {
    icon: Globe,
    title: "Mission & Outreach",
    desc: "We deploy student teams to underserved communities across Nigeria, providing free medical care, health education and the hope of the Gospel.",
  },
];

// Chapter/zone counts come from the CMS; see StudentsArmStats below.
const newsletters = [
  {
    title: "Wholeness Journal",
    desc: "Annual academic and devotional journal featuring peer-reviewed articles, reflections, and chapter reports from across Nigeria.",
  },
  {
    title: "Wholeness Magazine",
    desc: "Flagship publication with news, reports, enriching articles and future plans for CMDA student members.",
  },
  {
    title: "Missions Exploits",
    desc: "Annual publication documenting the missions activities and experiences of student members.",
  },
  {
    title: "Chapter Newsletters",
    desc: "Regular newsletters from local chapters sharing fellowship updates, testimonies and prayer points.",
  },
];

function StudentsArmPage() {
  const { data, stats: liveStats, page } = Route.useLoaderData();
  const nec = matchExecutives([{ positions: NATIONAL_EXECUTIVE_POSITIONS }], data.nec);
  const necSlots = [...(nec.groups[0]?.slots ?? []), ...nec.extras];
  // Counts come from the CMS so they cannot drift from what admins manage.
  const stats = [
    { value: formatTotal(ORG_TOTALS.studentMembers), label: "Student members" },
    { value: liveCount(liveStats?.chapters) ?? "40", label: "Student chapters" },
    { value: liveCount(liveStats?.zones) ?? "3", label: "Zones" },
  ];
  return (
    <CmsPage
      page={page}
      stackSections
      eyebrow="Students' Arm"
      title="Building faith, excellence and service in the next generation"
      intro="Since 1981, CMDA Nigeria's student fellowship has grown into one of the largest Christian medical student movements in the world — shaping doctors who practise with conviction, compassion and skill."
    >
      {/* Overview */}
      <Section className="paper">
        <div className="mx-auto grid max-w-6xl gap-16 lg:grid-cols-[1fr_1fr] lg:items-center">
          <Reveal>
            <div className="space-y-6">
              <div className="flex items-center gap-4">
                <p className="eyebrow text-cmda-green">Our story</p>
              </div>
              <h2 className="display-2 text-balance">From 17 chapters to a nationwide movement</h2>
              <div className="space-y-4 text-base leading-relaxed text-muted-foreground">
                <p>
                  The medical students' movement was founded in 1981 as the Intercollegiate
                  Christian Medical and Dental Association — Students Section (ICMDA-SS). Within a
                  decade it had become the largest student body of its kind in the world.
                </p>
                <p>
                  In 1985, students produced the first edition of their journal after securing a
                  loan of ₦30,000. The journal was launched at the annual conference in Port
                  Harcourt, which attracted more than 600 participants from 17 university teaching
                  hospitals.
                </p>
                <p>
                  Today, the student arm spans over 60 chapters across Nigerian universities, with{" "}
                  {formatTotal(ORG_TOTALS.studentMembers)} active members engaged in academic
                  excellence, spiritual growth, clinical outreach and leadership development.
                </p>
              </div>
            </div>
          </Reveal>

          <Reveal delay={120}>
            <div className="space-y-6">
              <div className="framed">
                <div className="relative aspect-[3.75/1] overflow-hidden">
                  <img
                    src="/gallery/students/students-01.webp"
                    alt="CMDA Nigeria students worshipping at the student conference"
                    loading="lazy"
                    className="h-full w-full object-cover object-center"
                  />
                </div>
              </div>
              <div className="framed">
                <div className="relative aspect-[3.75/1] overflow-hidden">
                  <img
                    src="/gallery/students/students-03.webp"
                    alt="CMDA Nigeria students taking notes during a conference session"
                    loading="lazy"
                    className="h-full w-full object-cover object-center"
                  />
                </div>
              </div>
              <div className="w-56 bg-primary-deep p-6 text-primary-foreground shadow-elegant">
                <p className="font-display text-4xl leading-none font-extrabold text-cmda-green-light">
                  {formatTotal(ORG_TOTALS.studentMembers)}
                </p>
                <p className="mt-3 text-xs leading-relaxed text-primary-foreground/75">
                  Active student members across Nigeria
                </p>
              </div>
            </div>
          </Reveal>
        </div>
      </Section>

      {/* Stats */}
      <Section className="bg-primary-deep text-primary-foreground">
        <div className="mx-auto grid max-w-5xl grid-cols-2 gap-8 lg:grid-cols-4">
          {stats.map((s) => (
            <Reveal key={s.label}>
              <div className="text-center">
                <p className="font-display text-3xl font-extrabold tracking-tight text-cmda-green-light lg:text-4xl">
                  {s.value}
                </p>
                <p className="mt-2 text-xs tracking-wide uppercase text-primary-foreground/60">
                  {s.label}
                </p>
              </div>
            </Reveal>
          ))}
        </div>
      </Section>

      {/* Highlights */}
      <Section className="bg-muted">
        <SectionHead eyebrow="What we do" title="Equipping students for faith and practice" />
        <div className="mt-16 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {highlights.map((h) => (
            <Reveal key={h.title}>
              <div className="border border-border bg-background p-8 transition-shadow hover:shadow-card">
                <h.icon className="mb-4 size-8 text-cmda-green" aria-hidden="true" />
                <h3 className="font-display text-lg font-bold tracking-tight text-foreground">
                  {h.title}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{h.desc}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </Section>

      <ExecutiveBlock
        id="nec"
        eyebrow="Students' Executive Committee"
        title="National Executive Committee"
        intro="The officers and zonal coordinators leading CMDA Nigeria's Students' Arm. Names and photos are published from the CMS."
        slots={necSlots}
      />
      <ArmZones
        zones={data.zones}
        title={
          liveStats?.chapters != null && liveStats?.zones != null
            ? `${liveStats.chapters} student chapters across ${liveStats.zones} zones`
            : "Student chapters across the nation"
        }
        intro="Click a chapter to explore its leadership, activities and events."
      />
      <ArmAnnouncements announcements={data.announcements} title="Student notices" />

      {/* Gallery */}
      <Section className="bg-muted">
        <SectionHead eyebrow="Gallery" title="Life in the student fellowship" />
        <div className="mt-16">
          <PhotoGallery photos={STUDENT_GALLERY} />
        </div>
      </Section>

      {/* Newsletters */}
      <Section className="paper">
        <SectionHead eyebrow="Newsletters & publications" title="Stay informed and inspired" />
        <div className="mt-16 grid gap-6 sm:grid-cols-2">
          {newsletters.map((n) => (
            <Reveal key={n.title}>
              <div className="border border-border bg-background p-6 transition-shadow hover:shadow-card">
                <Newspaper className="mb-3 size-6 text-cmda-green" aria-hidden="true" />
                <h3 className="font-display text-lg font-bold tracking-tight text-foreground">
                  {n.title}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{n.desc}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </Section>

      {/* CTA */}
      <Section className="bg-primary-deep text-primary-foreground">
        <Reveal className="mx-auto max-w-3xl text-center">
          <h2 className="display-2 text-balance">Join the Student Arm</h2>
          <p className="lede mt-6 text-primary-foreground/75">
            Connect with a CMDA chapter at your university and start your journey of faith,
            excellence and service.
          </p>
          <div className="mt-10 flex flex-wrap justify-center gap-4">
            <Link to="/membership" className={cn(buttonVariants({ variant: "gold", size: "lg" }))}>
              Become a Member
            </Link>
            <Link to="/contact" className={cn(buttonVariants({ variant: "onDark", size: "lg" }))}>
              Contact Us
            </Link>
          </div>
        </Reveal>
      </Section>
    </CmsPage>
  );
}
