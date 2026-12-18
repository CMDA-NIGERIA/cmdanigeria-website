import type { SubmissionKind } from "../../forms/validate";

export interface SubmissionRow {
  id: string;
  kind: SubmissionKind;
  name: string | null;
  email: string;
  phone: string | null;
  subject: string | null;
  message: string | null;
  details: Record<string, unknown> | null;
  status: "new" | "handled";
  createdAt: string;
  handledAt: string | null;
  handledBy: string | null;
}

export interface SubmissionListResult {
  ok: boolean;
  error?: string;
  rows: SubmissionRow[];
  counts: Partial<Record<SubmissionKind, { total: number; open: number }>>;
  /** True when more rows exist than were returned. */
  truncated?: boolean;
}

export interface SubmissionMutationResult {
  ok: boolean;
  error?: string;
}
