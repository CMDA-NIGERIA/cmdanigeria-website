import { query } from "../admin/db/client";
import { ADMIN_DDL_STATEMENTS } from "../admin/db/schema";

/** The DDL for the submissions table and its indexes (all `if not exists`). */
export const SUBMISSIONS_DDL = ADMIN_DDL_STATEMENTS.filter((statement) =>
  statement.includes("admin_form_submissions"),
);

let ensured: Promise<void> | null = null;

/**
 * Create the submissions table on first use, so the forms work on a
 * deployment where `npm run admin:migrate` has not been re-run since the
 * table was added. Idempotent; runs at most once per server instance unless
 * it fails, in which case the next request tries again.
 */
export function ensureSubmissionsTable(): Promise<void> {
  if (!ensured) {
    ensured = (async () => {
      for (const statement of SUBMISSIONS_DDL) await query(statement);
    })().catch((error: unknown) => {
      ensured = null;
      throw error;
    });
  }
  return ensured;
}
