import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";

import { PageHero } from "@/components/site/PageHero";
import { Button, Section } from "@/components/site/primitives";
import { formatDate } from "@/components/site/org/cards";
import { fetchBlogPosts, type BlogSummary } from "@/content/blog";
import { cn } from "@/lib/utils";

const title = "Our Blog | CMDA Nigeria";
const description =
  "Issues of The Prescription and articles by members of the Christian Medical and Dental Association of Nigeria.";

const PAGE_SIZE = 12;

const filters = [
  { value: "all", label: "All" },
  { value: "prescription", label: "The Prescription" },
  { value: "article", label: "Articles" },
] as const;

export const Route = createFileRoute("/blog/")({
  loader: async () => ({ posts: await fetchBlogPosts() }),
  component: BlogPage,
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

function BlogPage() {
  const { posts } = Route.useLoaderData();
  const [filter, setFilter] = useState<(typeof filters)[number]["value"]>("all");
  const [shown, setShown] = useState(PAGE_SIZE);
  const matching = posts.filter((post) => filter === "all" || post.kind === filter);

  return (
    <>
      <PageHero
        eyebrow="Our Blog"
        title="Letters and stories from the family"
        intro="Read The Prescription, our monthly newsletter, and articles written by CMDA Nigeria members."
      />
      <Section className="paper">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter posts">
          {filters.map((item) => (
            <button
              key={item.value}
              type="button"
              aria-pressed={filter === item.value}
              onClick={() => {
                setFilter(item.value);
                setShown(PAGE_SIZE);
              }}
              className={cn(
                "border px-4 py-2 text-sm font-semibold transition-colors",
                filter === item.value
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background text-foreground hover:border-primary",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {matching.slice(0, shown).map((post) => (
            <BlogCard key={post.slug} post={post} />
          ))}
        </div>
        {matching.length > shown ? (
          <div className="mt-12 text-center">
            <Button variant="outline" onClick={() => setShown((count) => count + PAGE_SIZE)}>
              Show more
            </Button>
          </div>
        ) : null}
      </Section>
    </>
  );
}

function BlogCard({ post }: { post: BlogSummary }) {
  return (
    <Link
      to="/blog/$slug"
      params={{ slug: post.slug }}
      className="group flex h-full flex-col border border-border bg-background transition-shadow hover:shadow-card"
    >
      {post.cover ? (
        <img
          src={post.cover}
          alt=""
          loading="lazy"
          className="aspect-video w-full border-b border-border object-cover"
        />
      ) : null}
      <div className="flex flex-1 flex-col p-6">
        <div className="flex flex-wrap items-center gap-3">
          <span className="eyebrow text-cmda-green">
            {post.kind === "prescription" ? "The Prescription" : "Article"}
          </span>
          <span className="text-xs text-muted-foreground">{formatDate(post.date)}</span>
        </div>
        <h2 className="mt-3 font-display text-lg font-bold leading-snug tracking-tight text-foreground group-hover:text-primary">
          {post.title}
        </h2>
        <p className="mt-2 line-clamp-3 flex-1 text-sm leading-relaxed text-muted-foreground">
          {post.excerpt}
        </p>
        <span className="mt-4 font-display text-sm font-semibold text-cmda-green">Read more</span>
      </div>
    </Link>
  );
}
