import { getWriteClient } from "@/sanity/client";
import { query } from "../db/client";
import { getOrgOptions } from "./org";
import type { ChapterAdminReadiness } from "./types";
import { summarizeChapterCoverage } from "./chapter-coverage";

/**
 * Can chapter admins actually save their pages on this deployment? Checks the
 * CMS write token with a dry-run patch (nothing is written), that the
 * migration created the chapter_admin role, and how many chapters have an admin.
 */
export async function getChapterAdminReadiness(): Promise<ChapterAdminReadiness> {
  const org = await getOrgOptions().catch(() => ({ chapters: [], regions: [], zones: [] }));

  let roleConfigured = false;
  let grantedSlugs: string[] = [];
  try {
    const roles = await query<{ c: number }>(
      "select count(*)::int as c from admin_roles where key = 'chapter_admin'",
    );
    roleConfigured = (roles[0]?.c ?? 0) > 0;
    const rows = await query<{ chapter_slug: string }>(
      `select distinct ur.chapter_slug
       from admin_user_roles ur
       join admin_roles r on r.id = ur.role_id
       join admin_users u on u.id = ur.user_id
       where r.key = 'chapter_admin' and ur.chapter_slug is not null and u.is_active`,
    );
    grantedSlugs = rows.map((row) => row.chapter_slug);
  } catch (error) {
    console.error("[admin:settings] chapter readiness query failed", error);
  }

  let writeAccess: ChapterAdminReadiness["writeAccess"] = "missing_token";
  let writeError: string | null = null;
  const client = getWriteClient();
  const probe = org.chapters[0];
  if (client) {
    if (!probe) {
      writeAccess = "untested";
      writeError = "No chapters exist yet, so the write check could not run.";
    } else {
      try {
        const id = await client.fetch<string | null>(
          `*[_type == "chapter" && slug.current == $slug && !(_id in path("drafts.**"))][0]._id`,
          { slug: probe.slug },
        );
        if (!id) throw new Error("Chapter not found for the write check.");
        // dryRun: the API checks permissions and validates, but stores nothing.
        await client.patch(id).setIfMissing({ active: true }).commit({ dryRun: true });
        writeAccess = "ok";
      } catch (error) {
        writeAccess = "denied";
        const status = (error as { statusCode?: unknown })?.statusCode;
        writeError =
          status === 401 || status === 403
            ? "The CMS rejected the write token. Give the token Editor (write) access."
            : error instanceof Error
              ? error.message.slice(0, 200)
              : "The write check failed.";
      }
    }
  }

  return {
    writeAccess,
    writeError,
    roleConfigured,
    ...summarizeChapterCoverage(org.chapters, grantedSlugs),
  };
}
