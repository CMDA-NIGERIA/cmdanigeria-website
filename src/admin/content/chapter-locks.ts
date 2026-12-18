import { ROLE_DEFINITIONS, isRoleKey } from "../rbac/roles";

/**
 * Chapter fields only an arm-wide (or system) editor may change. A chapter
 * admin edits their chapter's public page, but must not rename its web address
 * (that would orphan their own grant), move it to another arm, reorder it
 * among other chapters, or hide it from the public site.
 */
export const CHAPTER_LOCKED_FIELDS = ["slug", "arm", "order", "active"] as const;
export type ChapterLockedField = (typeof CHAPTER_LOCKED_FIELDS)[number];

export interface LockRole {
  /** Role key — `roleKey` on the server actor, `key` in the client session. */
  role: string;
  scope: {
    arm?: string | undefined;
    regionSlug?: string | undefined;
    chapterSlug?: string | undefined;
  };
}

/**
 * True when the caller may edit this chapter only through a chapter-level
 * grant — i.e. no role grants `chapters.write` at system or arm level covering
 * the chapter's arm. A missing arm is treated as needing a system grant.
 */
export function chapterFieldsLocked(
  roles: LockRole[],
  chapterArm: string | null | undefined,
): boolean {
  for (const entry of roles) {
    if (!isRoleKey(entry.role)) continue;
    if (!ROLE_DEFINITIONS[entry.role].permissions.includes("chapters.write")) continue;
    const { arm, regionSlug, chapterSlug } = entry.scope;
    if (chapterSlug || regionSlug) continue;
    if (!arm) return false;
    if (chapterArm && arm === chapterArm) return false;
  }
  return true;
}

export function lockedChapterFieldsIn(fields: Record<string, unknown>): ChapterLockedField[] {
  return CHAPTER_LOCKED_FIELDS.filter((key) => key in fields);
}
