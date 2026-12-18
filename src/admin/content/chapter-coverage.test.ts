import { describe, expect, it } from "vitest";
import { summarizeChapterCoverage } from "./chapter-coverage";

describe("summarizeChapterCoverage", () => {
  const chapters = [
    { slug: "unth", name: "UNTH", arm: "students" },
    { slug: "luth", name: "LUTH", arm: "students" },
    { slug: "abuja", name: "Abuja", arm: "doctors" },
  ];

  it("counts covered chapters and lists the rest", () => {
    const result = summarizeChapterCoverage(chapters, ["unth", "unth", "abuja"]);
    expect(result.chapterCount).toBe(3);
    expect(result.chaptersWithAdmin).toBe(2);
    expect(result.chaptersWithoutAdmin.map((chapter) => chapter.slug)).toEqual(["luth"]);
    expect(result.orphanGrants).toEqual([]);
  });

  it("flags grants for chapters that no longer exist", () => {
    const result = summarizeChapterCoverage(chapters, ["old-chapter", "unth"]);
    expect(result.orphanGrants).toEqual(["old-chapter"]);
    expect(result.chaptersWithAdmin).toBe(1);
  });
});
