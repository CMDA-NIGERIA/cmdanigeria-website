import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { withDefaultCover, withStorePublications } from "./publications";

const issue = (title: string, slug: string, url?: string) => ({
  _id: slug,
  title,
  slug,
  cover: url ? { asset: { url } } : null,
});

describe("publication covers", () => {
  it("gives both Wholeness entries the store cover", () => {
    for (const slug of ["wholeness-journal", "wholeness-magazine"]) {
      expect(withDefaultCover(issue("Wholeness", slug)).cover?.asset?.url).toBe(
        "/images/publications/wholeness-journal.webp",
      );
    }
  });

  it("keeps a cover uploaded in the admin", () => {
    const uploaded = issue("Wholeness Journal", "wholeness-journal", "https://cdn/x.png");
    expect(withDefaultCover(uploaded).cover?.asset?.url).toBe("https://cdn/x.png");
  });

  it("adds store titles after CMS ones without repeating them", () => {
    const titles = withStorePublications([issue("Multiply", "multiply")]).map((p) => p.title);
    expect(titles).toEqual(["Multiply", "Aflame for Christ", "Logo Exploration"]);
  });

  it("points at images that exist", () => {
    for (const item of withStorePublications([issue("W", "wholeness-journal")])) {
      expect(existsSync(`public${item.cover?.asset?.url}`)).toBe(true);
    }
  });
});
