import { createServerFn } from "@tanstack/react-start";

/** h heading, p paragraph, li list item, i image path, v YouTube video id. */
export interface BlogBlock {
  t: "h" | "p" | "li" | "i" | "v";
  x: string;
}

export interface BlogSummary {
  slug: string;
  title: string;
  date: string;
  kind: "prescription" | "article";
  cover: string | null;
  excerpt: string;
}

export interface BlogPost extends BlogSummary {
  /** The opening letter of an issue, when it is not already in the body. */
  lead: string;
  body: BlogBlock[];
}

// Imported inside the handlers so the full archive never reaches the browser.
async function loadPosts(): Promise<BlogPost[]> {
  const archive = await import("./blog.json");
  return archive.default as BlogPost[];
}

export const fetchBlogPosts = createServerFn({ method: "GET" }).handler(
  async (): Promise<BlogSummary[]> =>
    (await loadPosts()).map(({ slug, title, date, kind, cover, excerpt }) => ({
      slug,
      title,
      date,
      kind,
      cover,
      excerpt,
    })),
);

export const fetchBlogPost = createServerFn({ method: "GET" })
  .validator((slug: string) => slug)
  .handler(
    async ({ data }): Promise<BlogPost | null> =>
      (await loadPosts()).find((post) => post.slug === data) ?? null,
  );
