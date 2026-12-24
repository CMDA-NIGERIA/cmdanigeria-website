import { createFileRoute } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";

import { PageHero } from "@/components/site/PageHero";
import { Section } from "@/components/site/primitives";
import { formatDate } from "@/components/site/org/cards";
import { pressItems } from "@/content/newsroom";

const title = "Newsroom | CMDA Nigeria";
const description =
  "Health stories in the Nigerian and international press, selected by CMDA Nigeria for its members.";

export const Route = createFileRoute("/newsroom")({
  component: NewsroomPage,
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

function NewsroomPage() {
  return (
    <>
      <PageHero
        eyebrow="Newsroom"
        title="Health in the news"
        intro="Stories from the press that matter to Christian healthcare professionals. Each one opens on the publisher’s own website."
      />
      <Section className="paper">
        <ul className="mx-auto max-w-4xl divide-y divide-border border-y border-border">
          {pressItems.map((item) => (
            <li key={item.url}>
              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-start justify-between gap-6 py-6"
              >
                <div>
                  <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="eyebrow text-cmda-green">{item.source}</span>
                    <span className="text-xs text-muted-foreground">
                      Shared {formatDate(item.shared)}
                    </span>
                  </p>
                  <h2 className="mt-2 font-display text-lg font-bold leading-snug tracking-tight text-foreground group-hover:text-primary">
                    {item.title}
                    <span className="sr-only"> (opens in a new tab)</span>
                  </h2>
                </div>
                <ArrowUpRight
                  className="mt-1 size-5 shrink-0 text-muted-foreground group-hover:text-primary"
                  aria-hidden="true"
                />
              </a>
            </li>
          ))}
        </ul>
      </Section>
    </>
  );
}
