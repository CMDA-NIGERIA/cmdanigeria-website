import type { ChapterAdminReadiness } from "./types";

/**
 * Pure summary of chapter coverage: which chapters have an admin, and which
 * chapter-admin grants point at a chapter that no longer exists in the CMS.
 */
export function summarizeChapterCoverage(
  chapters: { slug: string; name: string; arm: string }[],
  grantedSlugs: string[],
): Pick<
  ChapterAdminReadiness,
  "chapterCount" | "chaptersWithAdmin" | "chaptersWithoutAdmin" | "orphanGrants"
> {
  const granted = new Set(grantedSlugs);
  const known = new Set(chapters.map((chapter) => chapter.slug));
  const without = chapters
    .filter((chapter) => !granted.has(chapter.slug))
    .map((chapter) => ({ slug: chapter.slug, name: chapter.name, arm: chapter.arm }));
  return {
    chapterCount: chapters.length,
    chaptersWithAdmin: chapters.length - without.length,
    chaptersWithoutAdmin: without,
    orphanGrants: [...granted].filter((slug) => !known.has(slug)).sort(),
  };
}
