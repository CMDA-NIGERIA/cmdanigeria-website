import type { ReactNode } from "react";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft, CalendarDays } from "lucide-react";

import { PageHero } from "@/components/site/PageHero";
import { Section, buttonVariants } from "@/components/site/primitives";
import { formatDate } from "@/components/site/org/cards";
import { fetchBlogPost, type BlogBlock } from "@/content/blog";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/blog/$slug")({
  loader: async ({ params }) => {
    const post = await fetchBlogPost({ data: params.slug });
    if (!post) throw notFound();
    return { post };
  },
  component: BlogPostPage,
  notFoundComponent: BlogPostNotFound,
  head: ({ loaderData }) => {
    const post = loaderData?.post;
    const title = post ? `${post.title} | CMDA Nigeria` : "Our Blog | CMDA Nigeria";
    const description = post?.excerpt || "Letters and stories from CMDA Nigeria.";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "article" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
});

function BlogPostNotFound() {
  return (
    <>
      <PageHero
        eyebrow="Our Blog"
        title="Post not found"
        intro="This post may have moved or the address may be incorrect."
      />
      <Section className="paper">
        <div className="text-center">
          <Link to="/blog" className={cn(buttonVariants({ variant: "primary" }))}>
            Back to all posts
          </Link>
        </div>
      </Section>
    </>
  );
}

function renderBlocks(blocks: BlogBlock[], title: string): ReactNode[] {
  const out: ReactNode[] = [];
  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];
    if (!block) continue;
    if (block.t === "li") {
      const items = [block.x];
      while (blocks[i + 1]?.t === "li") items.push(blocks[++i]?.x ?? "");
      out.push(
        <ul key={i} className="mt-4 list-disc space-y-2 pl-6 marker:text-gold">
          {items.map((item, n) => (
            <li key={n}>{item}</li>
          ))}
        </ul>,
      );
    } else if (block.t === "h") {
      out.push(
        <h2
          key={i}
          className="mt-10 font-display text-xl font-bold leading-snug tracking-tight text-primary"
        >
          {block.x}
        </h2>,
      );
    } else if (block.t === "i") {
      out.push(
        <img
          key={i}
          src={block.x}
          alt=""
          loading="lazy"
          className="mx-auto mt-8 max-h-[36rem] w-auto max-w-full border border-border"
        />,
      );
    } else if (block.t === "v") {
      out.push(
        <iframe
          key={i}
          src={`https://www.youtube-nocookie.com/embed/${block.x}`}
          title={`Video from ${title}`}
          loading="lazy"
          allow="encrypted-media; picture-in-picture; fullscreen"
          referrerPolicy="strict-origin-when-cross-origin"
          className="mt-6 aspect-video w-full border border-border"
        />,
      );
    } else {
      out.push(
        <p key={i} className="mt-4">
          {block.x}
        </p>,
      );
    }
  }
  return out;
}

function BlogPostPage() {
  const { post } = Route.useLoaderData();
  return (
    <>
      <PageHero
        eyebrow={post.kind === "prescription" ? "The Prescription" : "Our Blog"}
        title={post.title}
        intro={
          post.kind === "prescription"
            ? "News, reports and encouragement for the CMDA Nigeria family."
            : "An article from the CMDA Nigeria blog."
        }
      />
      <Section className="paper">
        <article className="mx-auto max-w-3xl">
          <Link
            to="/blog"
            className="inline-flex items-center gap-2 text-sm font-semibold text-cmda-green hover:text-cmda-green-deep"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            All posts
          </Link>
          <p className="mt-6 flex items-center gap-2 border-b border-border pb-6 text-sm text-muted-foreground">
            <CalendarDays className="size-4" aria-hidden="true" />
            {formatDate(post.date)}
          </p>
          {post.cover ? (
            <img src={post.cover} alt="" className="mt-8 w-full border border-border" />
          ) : null}
          <div className="mt-8 break-words text-base leading-relaxed text-foreground">
            {post.lead ? (
              <p className="border-l-4 border-gold pl-5 text-lg text-primary">{post.lead}</p>
            ) : null}
            {renderBlocks(post.body, post.title)}
          </div>
        </article>
      </Section>
    </>
  );
}
