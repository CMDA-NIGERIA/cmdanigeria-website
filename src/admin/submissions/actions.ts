import { query } from "../db/client";
import { getCurrentActor, type CurrentActorResult } from "../auth/actions";
import { recordAudit } from "../audit/record";
import type { PermissionKey } from "../rbac/permissions";
import { isSubmissionKind } from "../../forms/validate";
import { ensureSubmissionsTable } from "../../forms/table";
import type { SubmissionListResult, SubmissionRow, SubmissionMutationResult } from "./types";

const PAGE_LIMIT = 300;

async function requirePermission(permission: PermissionKey): Promise<CurrentActorResult | null> {
  const session = await getCurrentActor();
  if (!session || !session.permissions.includes(permission)) return null;
  return session;
}

interface DbRow {
  id: string;
  kind: string;
  name: string | null;
  email: string;
  phone: string | null;
  subject: string | null;
  message: string | null;
  details: unknown;
  status: string;
  created_at: string | Date;
  handled_at: string | Date | null;
  handled_by_name: string | null;
}

function iso(value: string | Date | null): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function toRow(row: DbRow): SubmissionRow | null {
  if (!isSubmissionKind(row.kind)) return null;
  const details =
    row.details && typeof row.details === "object" && !Array.isArray(row.details)
      ? (row.details as Record<string, unknown>)
      : null;
  return {
    id: row.id,
    kind: row.kind,
    name: row.name,
    email: row.email,
    phone: row.phone,
    subject: row.subject,
    message: row.message,
    details,
    status: row.status === "handled" ? "handled" : "new",
    createdAt: iso(row.created_at) ?? new Date(0).toISOString(),
    handledAt: iso(row.handled_at),
    handledBy: row.handled_by_name,
  };
}

export async function listSubmissions(input: { kind?: unknown }): Promise<SubmissionListResult> {
  const session = await requirePermission("submissions.read");
  if (!session) {
    return {
      ok: false,
      error: "You do not have permission to view submissions.",
      rows: [],
      counts: {},
    };
  }
  const kind = isSubmissionKind(input?.kind) ? input.kind : null;
  try {
    await ensureSubmissionsTable();
    const [rows, counts] = await Promise.all([
      query<DbRow>(
        `select s.id, s.kind, s.name, s.email, s.phone, s.subject, s.message, s.details,
                s.status, s.created_at, s.handled_at, u.name as handled_by_name
         from admin_form_submissions s
         left join admin_users u on u.id = s.handled_by
         where ($1::text is null or s.kind = $1)
         order by s.created_at desc
         limit ${PAGE_LIMIT}`,
        [kind],
      ),
      query<{ kind: string; total: number; open: number }>(
        `select kind, count(*)::int as total,
                count(*) filter (where status = 'new')::int as open
         from admin_form_submissions group by kind`,
      ),
    ]);
    const countMap: SubmissionListResult["counts"] = {};
    for (const entry of counts) {
      if (isSubmissionKind(entry.kind)) {
        countMap[entry.kind] = { total: entry.total, open: entry.open };
      }
    }
    return {
      ok: true,
      rows: rows.map(toRow).filter((row): row is SubmissionRow => row !== null),
      counts: countMap,
      truncated: rows.length === PAGE_LIMIT,
    };
  } catch (error) {
    console.error("[admin:submissions] list failed", error);
    return {
      ok: false,
      error:
        "Submissions could not be loaded. If this is a new deployment, run `npm run admin:migrate` to create the submissions table.",
      rows: [],
      counts: {},
    };
  }
}

export async function setSubmissionHandled(input: {
  id?: unknown;
  handled?: unknown;
}): Promise<SubmissionMutationResult> {
  const session = await requirePermission("submissions.write");
  if (!session) return { ok: false, error: "You do not have permission to change submissions." };
  const id = typeof input?.id === "string" ? input.id.trim() : "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { ok: false, error: "That submission was not found." };
  const handled = input?.handled === true;
  try {
    const updated = await query<{ id: string }>(
      handled
        ? `update admin_form_submissions set status = 'handled', handled_at = now(), handled_by = $2
           where id = $1 returning id`
        : `update admin_form_submissions set status = 'new', handled_at = null, handled_by = null
           where id = $1 and $2::uuid is not null returning id`,
      [id, session.user.id],
    );
    if (!updated.length) return { ok: false, error: "That submission was not found." };
    await recordAudit({
      actorUserId: session.user.id,
      action: handled ? "submission.handled" : "submission.reopened",
      targetType: "form_submission",
      targetId: id,
      outcome: "success",
    });
    return { ok: true };
  } catch (error) {
    console.error("[admin:submissions] update failed", error);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}

/** Every newsletter email, oldest first, for exporting to a mailing tool. */
export async function exportNewsletterEmails(): Promise<
  { ok: true; rows: { email: string; createdAt: string }[] } | { ok: false; error: string }
> {
  const session = await requirePermission("submissions.read");
  if (!session) return { ok: false, error: "You do not have permission to export sign-ups." };
  try {
    const rows = await query<{ email: string; created_at: string | Date }>(
      `select email, created_at from admin_form_submissions
       where kind = 'newsletter' order by created_at asc`,
    );
    await recordAudit({
      actorUserId: session.user.id,
      action: "submission.newsletter_export",
      targetType: "form_submission",
      outcome: "success",
    });
    return {
      ok: true,
      rows: rows.map((row) => ({ email: row.email, createdAt: iso(row.created_at) ?? "" })),
    };
  } catch (error) {
    console.error("[admin:submissions] export failed", error);
    return { ok: false, error: "Sign-ups could not be exported." };
  }
}
