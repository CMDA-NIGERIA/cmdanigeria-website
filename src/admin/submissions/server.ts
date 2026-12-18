import { createServerFn } from "@tanstack/react-start";
import type { SubmissionListResult, SubmissionMutationResult } from "./types";

export type { SubmissionListResult, SubmissionMutationResult, SubmissionRow } from "./types";

export const listSubmissionsAction = createServerFn({ method: "GET", strict: false })
  .validator((kind: string | null) => (typeof kind === "string" ? kind : null))
  .handler(async ({ data: kind }): Promise<SubmissionListResult> => {
    const { listSubmissions } = await import("./actions");
    return listSubmissions({ kind });
  });

export const setSubmissionHandledAction = createServerFn({ method: "POST", strict: false })
  .validator((input: { id: string; handled: boolean }) => input)
  .handler(async ({ data }): Promise<SubmissionMutationResult> => {
    const { setSubmissionHandled } = await import("./actions");
    return setSubmissionHandled(data);
  });

export const exportNewsletterAction = createServerFn({ method: "GET", strict: false }).handler(
  async () => {
    const { exportNewsletterEmails } = await import("./actions");
    return exportNewsletterEmails();
  },
);
