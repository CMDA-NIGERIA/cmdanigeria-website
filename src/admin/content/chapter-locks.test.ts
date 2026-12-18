import { describe, expect, it } from "vitest";
import { chapterFieldsLocked, lockedChapterFieldsIn } from "./chapter-locks";

describe("chapterFieldsLocked", () => {
  it("locks a chapter admin out of structural fields", () => {
    const roles = [{ role: "chapter_admin", scope: { arm: "students", chapterSlug: "unth" } }];
    expect(chapterFieldsLocked(roles, "students")).toBe(true);
  });

  it("locks an admin of several chapters too", () => {
    const roles = [
      { role: "chapter_admin", scope: { arm: "students", chapterSlug: "unth" } },
      { role: "chapter_admin", scope: { arm: "students", chapterSlug: "luth" } },
    ];
    expect(chapterFieldsLocked(roles, "students")).toBe(true);
  });

  it("unlocks for a super admin", () => {
    expect(chapterFieldsLocked([{ role: "super_admin", scope: {} }], "students")).toBe(false);
  });

  it("unlocks for an arm admin of the chapter's arm only", () => {
    const roles = [{ role: "arm_admin", scope: { arm: "students" } }];
    expect(chapterFieldsLocked(roles, "students")).toBe(false);
    expect(chapterFieldsLocked(roles, "doctors")).toBe(true);
    expect(chapterFieldsLocked(roles, null)).toBe(true);
  });

  it("ignores roles without chapters.write and unknown roles", () => {
    expect(
      chapterFieldsLocked([{ role: "content_editor", scope: { arm: "students" } }], "students"),
    ).toBe(true);
    expect(chapterFieldsLocked([{ role: "made_up", scope: {} }], "students")).toBe(true);
    expect(chapterFieldsLocked([], "students")).toBe(true);
  });

  it("does not let a region admin unlock chapters", () => {
    const roles = [{ role: "region_admin", scope: { arm: "global", regionSlug: "west-africa" } }];
    expect(chapterFieldsLocked(roles, "global")).toBe(true);
  });
});

describe("lockedChapterFieldsIn", () => {
  it("lists only the locked keys present", () => {
    expect(lockedChapterFieldsIn({ name: "x", slug: "y", active: false })).toEqual([
      "slug",
      "active",
    ]);
    expect(lockedChapterFieldsIn({ mission: "x" })).toEqual([]);
  });
});
