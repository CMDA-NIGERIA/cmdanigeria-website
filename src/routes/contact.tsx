import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ArrowUpRight, Check, Clock, Mail, MapPin, Phone } from "lucide-react";
import { HoneypotField } from "@/forms/honeypot";
import { useFormSubmit } from "@/forms/use-submit";
import { CmsPage } from "@/components/site/CmsPage";
import { Button, Reveal, Section, SectionHead } from "@/components/site/primitives";
import { CONTACT } from "@/lib/contact";
import { fetchPageBySlug, fetchPageCounters } from "@/sanity/data";

const NATIONAL_OFFICE_COORDS = "8.954927,7.059332";
const MAPS_EMBED_SRC = `https://www.openstreetmap.org/export/embed.html?bbox=7.049332%2C8.944927%2C7.069332%2C8.964927&layer=mapnik&marker=8.954927%2C7.059332`;
const MAPS_LINK = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(NATIONAL_OFFICE_COORDS)}`;

const title = "Contact CMDA Nigeria | National Secretariat";
const description =
  "Reach the CMDA Nigeria National Secretariat in Abuja for membership, partnership, media and chapter enquiries.";

export const Route = createFileRoute("/contact")({
  loader: async () => {
    const [page, counters] = await Promise.all([
      fetchPageBySlug({ data: "contact" }),
      fetchPageCounters(),
    ]);
    return { page, counters };
  },
  component: ContactPage,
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

const details = [
  {
    Icon: MapPin,
    label: "National Office",
    value: "Wholeness House, Gwagwalada, FCT, Nigeria",
  },
  { Icon: MapPin, label: "Liaison Office", value: CONTACT.liaisonOffice },
  { Icon: MapPin, label: "Global Office", value: CONTACT.globalOffice },
  { Icon: Phone, label: "CMDA Nigeria", value: CONTACT.phone },
  { Icon: Phone, label: "CMDA Nigeria Global", value: CONTACT.phoneGlobal },
  { Icon: Clock, label: "Open hours", value: CONTACT.openHours },
  { Icon: Mail, label: "Email", value: CONTACT.email },
];

function ContactPage() {
  const { page, counters } = Route.useLoaderData();
  return (
    <CmsPage
      page={page}
      counters={counters}
      eyebrow="Contact"
      title="We would love to hear from you"
      intro="Whether you are joining the fellowship, partnering on a mission or making a media enquiry, our secretariat team is ready to help."
    >
      <Section>
        <div className="grid gap-14 lg:grid-cols-[1fr_1.2fr] lg:gap-20">
          <Reveal>
            <h2 className="font-display text-2xl font-extrabold sm:text-3xl">Get in touch</h2>
            <ul className="mt-8 space-y-6">
              {details.map(({ Icon, label, value }) => (
                <li key={label} className="flex gap-4">
                  <span className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-md bg-accent text-accent-foreground">
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="eyebrow text-muted-foreground">{label}</p>
                    <p className="mt-1 font-display text-base font-bold">{value}</p>
                  </div>
                </li>
              ))}
            </ul>
          </Reveal>

          <Reveal delay={120}>
            <ContactForm />
          </Reveal>
        </div>
      </Section>

      <Section id="location" className="bg-muted">
        <SectionHead
          eyebrow="Visit us"
          title="Wholeness House, Gwagwalada"
          intro="The CMDA Nigeria National Secretariat sits on Wholeness Road, beside the University of Abuja Teaching Hospital, Gwagwalada, FCT."
        />
        <Reveal className="mt-12">
          <div className="grid gap-6 lg:grid-cols-2">
            <figure className="relative overflow-hidden rounded-xl border border-border shadow-card">
              <img
                src="/images/wholeness-house.jpg"
                alt="Wholeness House, the CMDA Nigeria National Secretariat in Gwagwalada"
                width={1080}
                height={763}
                loading="lazy"
                className="h-72 w-full object-cover sm:h-96 lg:h-[480px]"
              />
              <figcaption className="absolute bottom-4 left-4 rounded-md bg-background/90 px-3 py-2 backdrop-blur-sm">
                <span className="block font-display text-sm font-bold text-foreground">
                  Wholeness House
                </span>
                <span className="block text-xs text-muted-foreground">National Secretariat</span>
              </figcaption>
            </figure>
            <div className="overflow-hidden rounded-xl border border-border shadow-card">
              <iframe
                title="Map showing Wholeness House, Gwagwalada, Abuja"
                src={MAPS_EMBED_SRC}
                className="h-80 w-full sm:h-96 lg:h-[480px]"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              Wholeness House — National Office, Gwagwalada, FCT, Nigeria.
            </p>
            <a
              href={MAPS_LINK}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-sm font-semibold text-cmda-green transition-colors hover:text-cmda-green-deep"
            >
              Open in Google Maps
              <ArrowUpRight className="size-4" aria-hidden="true" />
            </a>
          </div>
        </Reveal>
      </Section>
    </CmsPage>
  );
}

function ContactForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState("");
  const [sent, setSent] = useState(false);
  const { submit, pending, error } = useFormSubmit();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const ok = await submit({ kind: "contact", name, email, subject, message, website });
    if (ok) {
      setSent(true);
      setName("");
      setEmail("");
      setSubject("");
      setMessage("");
    }
  }

  if (sent) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="rounded-xl border border-border bg-card p-8 text-center"
      >
        <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-cmda-green text-primary-foreground">
          <Check className="size-6" aria-hidden="true" />
        </span>
        <h3 className="mt-5 font-display text-xl font-extrabold">Message sent</h3>
        <p className="mt-2 text-sm text-muted-foreground">
          Thank you. Our secretariat team will reply to you by email, usually within two working
          days.
        </p>
        <Button type="button" variant="outline" className="mt-6" onClick={() => setSent(false)}>
          Send another message
        </Button>
      </div>
    );
  }

  return (
    <form
      className="relative rounded-xl border border-border bg-card p-8"
      onSubmit={handleSubmit}
      aria-label="Contact form"
    >
      <HoneypotField value={website} onChange={setWebsite} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          id="contact-name"
          label="Full name"
          value={name}
          onChange={setName}
          autoComplete="name"
        />
        <Field
          id="contact-email"
          label="Email address"
          type="email"
          value={email}
          onChange={setEmail}
          autoComplete="email"
        />
      </div>
      <div className="mt-5">
        <Field id="contact-subject" label="Subject" value={subject} onChange={setSubject} />
      </div>
      <div className="mt-5">
        <label htmlFor="contact-message" className="text-sm font-semibold">
          Message
        </label>
        <textarea
          id="contact-message"
          rows={5}
          required
          maxLength={5000}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          className="mt-2 w-full rounded-md border border-input bg-background px-4 py-3 text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        />
      </div>
      {error ? (
        <p role="alert" className="mt-4 text-sm font-medium text-destructive">
          {error}
        </p>
      ) : null}
      <Button type="submit" className="mt-6 w-full" disabled={pending}>
        {pending ? "Sending…" : "Send message"}
      </Button>
    </form>
  );
}

function Field({
  id,
  label,
  value,
  onChange,
  type = "text",
  autoComplete,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  autoComplete?: string;
}) {
  return (
    <div>
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      <input
        id={id}
        type={type}
        required
        value={value}
        onChange={(event) => onChange(event.target.value)}
        autoComplete={autoComplete}
        className="mt-2 h-11 w-full rounded-md border border-input bg-background px-4 text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      />
    </div>
  );
}
