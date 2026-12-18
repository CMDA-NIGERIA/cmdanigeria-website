import { createServerFn } from "@tanstack/react-start";
import type { SubmitFormResult } from "./actions";
import type { SubmissionInput } from "./validate";

export type { SubmitFormResult };

/** Public endpoint for the website forms. All checks happen in `submitForm`. */
export const submitFormAction = createServerFn({ method: "POST", strict: false })
  .validator((input: SubmissionInput) => input)
  .handler(async ({ data }): Promise<SubmitFormResult> => {
    const { submitForm } = await import("./actions");
    return submitForm(data);
  });
