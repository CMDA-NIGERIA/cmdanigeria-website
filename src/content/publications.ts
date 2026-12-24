import type { PrescriptionRecord, SanityImage } from "@/sanity/types";

const cover = (file: string, alt: string): SanityImage => ({
  asset: { url: `/images/publications/${file}.webp` },
  alt,
});

/** Covers for CMS publications, by slug, used until one is uploaded in the admin. */
const defaultCovers: Record<string, SanityImage> = {
  "wholeness-journal": cover(
    "wholeness-journal",
    "Cover of the Wholeness Journal, 13th Edition: Frontiers for Impact",
  ),
};

/** CMS publications kept off the list until a cover is uploaded in the admin. */
const hiddenWithoutCover = new Set([
  "the-prescription",
  "chapter-newsletters",
  "missions-exploits",
]);

/** CMS publications never listed: the Wholeness Journal entry covers this one. */
const removed = new Set(["wholeness-magazine"]);

/** Publications sold in the CMDA Nigeria store that have no CMS entry. */
const storePublications: PrescriptionRecord[] = [
  {
    _id: "store-aflame",
    title: "Aflame for Christ",
    kind: "magazine",
    issueDate: "2026-05-01",
    summary:
      "The magazine of CMDA Nigeria’s Lady Doctors and Students. The first edition is themed “For Such a Time as This”.",
    cover: cover("aflame-magazine", "Cover of Aflame for Christ magazine, first edition"),
  },
  {
    _id: "store-multiply",
    title: "Multiply",
    kind: "book",
    summary:
      "Unlocking the CMDA Giant for Health Marketplace Transformation. A book by Prof. Chima Ariel Onoka.",
    cover: cover("multiply", "Cover of the book Multiply by Chima Ariel Onoka"),
  },
  {
    _id: "store-logo-exploration",
    title: "Logo Exploration",
    kind: "book",
    summary:
      "The handbook that explains the CMDA Nigeria logo: a study on the essential tools for caring for the whole man.",
    cover: cover("logo-exploration", "Copies of the Logo Exploration handbook"),
  },
];

/** The store section listing every CMDA Nigeria publication on sale. */
export const STORE_PUBLICATIONS_URL =
  "https://merchandise.cmdanigeria.org/shop?category=Publications";

const soldTitles = new Set([
  "wholeness journal",
  ...storePublications.map((item) => item.title.toLowerCase()),
]);

export function isSoldInStore(issue: PrescriptionRecord): boolean {
  return soldTitles.has(issue.title.trim().toLowerCase());
}

export function withDefaultCover<T extends PrescriptionRecord>(issue: T): T {
  const fallback = defaultCovers[issue.slug ?? ""];
  return issue.cover?.asset?.url || !fallback ? issue : { ...issue, cover: fallback };
}

/** CMS publications first, then store titles the CMS does not already list. */
export function withStorePublications(issues: PrescriptionRecord[]): PrescriptionRecord[] {
  const listed = new Set(issues.map((issue) => issue.title.trim().toLowerCase()));
  return [
    ...issues
      .filter((issue) => !removed.has(issue.slug ?? ""))
      .map(withDefaultCover)
      .filter((issue) => issue.cover?.asset?.url || !hiddenWithoutCover.has(issue.slug ?? "")),
    ...storePublications.filter((item) => !listed.has(item.title.toLowerCase())),
  ];
}
