import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { isSoldInStore, withDefaultCover, withStorePublications } from "./publications";

const issue = (title: string, slug: string, url?: string) => ({
  _id: slug,
  title,
  slug,
  cover: url ? { asset: { url } } : null,
});

describe("publication covers", () => {
  it("gives the Wholeness Journal the store cover", () => {
    const journal = withDefaultCover(issue("Wholeness Journal", "wholeness-journal"));
    expect(journal.cover?.asset?.url).toBe("/images/publications/wholeness-journal.webp");
  });

  it("keeps a cover uploaded in the admin", () => {
    const uploaded = issue("Wholeness Journal", "wholeness-journal", "https://cdn/x.png");
    expect(withDefaultCover(uploaded).cover?.asset?.url).toBe("https://cdn/x.png");
  });

  it("adds store titles after CMS ones without repeating them", () => {
    const titles = withStorePublications([issue("Multiply", "multiply")]).map((p) => p.title);
    expect(titles).toEqual(["Multiply", "Aflame for Christ", "Logo Exploration"]);
  });

  it("hides the three without covers until one is uploaded, but keeps Touch Magazine", () => {
    const slugs = withStorePublications([
      issue("The Prescription", "the-prescription"),
      issue("Chapter Newsletters", "chapter-newsletters"),
      issue("Missions Exploits", "missions-exploits", "https://cdn/x.png"),
      issue("Touch Magazine", "touch-magazine"),
    ]).flatMap((p) => p.slug ?? []);
    expect(slugs).toEqual(["missions-exploits", "touch-magazine"]);
  });

  it("drops Wholeness Magazine and marks only store titles as on sale", () => {
    const list = withStorePublications([
      issue("Wholeness Magazine", "wholeness-magazine", "https://cdn/x.png"),
      issue("Touch Magazine", "touch-magazine"),
      issue("Wholeness Journal", "wholeness-journal"),
    ]);
    expect(list.map((p) => [p.title, isSoldInStore(p)])).toEqual([
      ["Touch Magazine", false],
      ["Wholeness Journal", true],
      ["Aflame for Christ", true],
      ["Multiply", true],
      ["Logo Exploration", true],
    ]);
  });

  it("points at images that exist", () => {
    for (const item of withStorePublications([issue("W", "wholeness-journal")])) {
      expect(existsSync(`public${item.cover?.asset?.url}`)).toBe(true);
    }
  });
});
