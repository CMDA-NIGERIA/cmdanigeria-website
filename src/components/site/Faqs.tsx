import { Link } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";

import { faqs, type Faq } from "@/content/faqs";
import { cn } from "@/lib/utils";
import { Section, SectionHead, buttonVariants } from "./primitives";

/** Native disclosure widgets, so answers work without JavaScript. */
export function FaqList({ items }: { items: Faq[] }) {
  return (
    <div className="divide-y divide-border border-y border-border">
      {items.map((faq) => (
        <details key={faq.question} className="group">
          <summary className="flex cursor-pointer list-none items-start justify-between gap-6 py-5 font-display text-base font-bold leading-snug text-foreground hover:text-primary md:text-lg [&::-webkit-details-marker]:hidden">
            {faq.question}
            <ChevronDown
              className="mt-0.5 size-5 shrink-0 text-cmda-green transition-transform group-open:rotate-180"
              aria-hidden="true"
            />
          </summary>
          <p className="max-w-3xl break-words pb-6 leading-relaxed text-muted-foreground">
            {faq.answer}
          </p>
        </details>
      ))}
    </div>
  );
}

export function HomeFaqs() {
  return (
    <Section id="faqs" className="bg-background">
      <div className="grid gap-12 lg:grid-cols-[1fr_1.4fr] lg:gap-16">
        <div>
          <SectionHead
            eyebrow="FAQs"
            title="Frequently asked questions"
            className="lg:flex-col lg:items-start"
          />
          <Link to="/faqs" className={cn(buttonVariants({ variant: "outline" }), "mt-8")}>
            See all FAQs
          </Link>
        </div>
        <FaqList items={faqs.filter((faq) => faq.home)} />
      </div>
    </Section>
  );
}
