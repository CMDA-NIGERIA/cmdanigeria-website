import { createFileRoute, Link } from "@tanstack/react-router";

import { FaqList } from "@/components/site/Faqs";
import { PageHero } from "@/components/site/PageHero";
import { Section, buttonVariants } from "@/components/site/primitives";
import { faqs } from "@/content/faqs";
import { cn } from "@/lib/utils";

const title = "Frequently Asked Questions | CMDA Nigeria";
const description =
  "Answers to common questions about CMDA Nigeria membership, dues, conferences and mission trips.";

export const Route = createFileRoute("/faqs")({
  component: FaqsPage,
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function FaqsPage() {
  return (
    <>
      <PageHero
        eyebrow="FAQs"
        title="Frequently asked questions"
        intro="Common questions about membership, conferences and missions."
      />
      <Section className="paper">
        <div className="mx-auto max-w-4xl">
          <FaqList items={faqs} />
          <div className="mt-14 text-center">
            <h2 className="font-display text-xl font-bold">Still have a question?</h2>
            <Link to="/contact" className={cn(buttonVariants({ variant: "primary" }), "mt-6")}>
              Contact us
            </Link>
          </div>
        </div>
      </Section>
    </>
  );
}
