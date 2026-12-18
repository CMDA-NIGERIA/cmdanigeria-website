import { useState } from "react";
import { submitFormAction } from "./server";
import type { SubmissionInput } from "./validate";

const NETWORK_ERROR =
  "Sorry, we couldn't send your form just now. Please check your connection and try again, or email info@cmdanigeria.org.";

/** Sends one website form; `submit` resolves true only when the server saved it. */
export function useFormSubmit() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(input: SubmissionInput): Promise<boolean> {
    setPending(true);
    setError(null);
    try {
      const result = await submitFormAction({ data: input });
      if (!result.ok) {
        setError(result.error ?? NETWORK_ERROR);
        return false;
      }
      return true;
    } catch {
      setError(NETWORK_ERROR);
      return false;
    } finally {
      setPending(false);
    }
  }

  return { submit, pending, error, setError };
}
