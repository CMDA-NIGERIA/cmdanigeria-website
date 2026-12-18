import { readEnv } from "../sanity/config";
import { SUBMISSION_KIND_LABELS, giftSummary, type CleanSubmission } from "./validate";

/**
 * Optional staff email for each submission, sent through Resend's HTTP API.
 * Turned on only when RESEND_API_KEY, FORMS_NOTIFY_EMAIL and FORMS_FROM_EMAIL
 * are all set. Submissions are always saved first, so a failed email never
 * loses a message — it is only logged.
 */
export function notificationsConfigured(): boolean {
  return Boolean(
    readEnv("RESEND_API_KEY") && readEnv("FORMS_NOTIFY_EMAIL") && readEnv("FORMS_FROM_EMAIL"),
  );
}

export function notificationText(submission: CleanSubmission, dashboardUrl: string | null): string {
  const lines: string[] = [
    `New ${SUBMISSION_KIND_LABELS[submission.kind].toLowerCase()} from the website.`,
    "",
  ];
  if (submission.name) lines.push(`Name: ${submission.name}`);
  lines.push(`Email: ${submission.email}`);
  if (submission.phone) lines.push(`Phone: ${submission.phone}`);
  if (submission.subject) lines.push(`Subject: ${submission.subject}`);
  const gift = giftSummary(submission.details);
  if (gift) lines.push(`Gift: ${gift}`);
  const details = submission.details ?? {};
  for (const [key, label] of [
    ["payment", "Payment method"],
    ["frequency", "Frequency"],
    ["country", "Country"],
    ["region", "Region"],
    ["firstTime", "First-time donor"],
    ["donorId", "Donor ID"],
  ] as const) {
    if (typeof details[key] === "string") lines.push(`${label}: ${details[key]}`);
  }
  if (submission.message) lines.push("", submission.message);
  if (dashboardUrl) lines.push("", `View and mark as handled: ${dashboardUrl}`);
  return lines.join("\n");
}

export async function notifyStaff(
  submission: CleanSubmission,
  dashboardUrl: string | null,
): Promise<void> {
  // Newsletter sign-ups are reviewed in the dashboard, not emailed one by one.
  if (submission.kind === "newsletter" || !notificationsConfigured()) return;
  const to = (readEnv("FORMS_NOTIFY_EMAIL") as string)
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
  const subjectLine =
    submission.kind === "contact" && submission.subject
      ? `Website message: ${submission.subject}`
      : `Website ${SUBMISSION_KIND_LABELS[submission.kind].toLowerCase()} from ${submission.name ?? submission.email}`;
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${readEnv("RESEND_API_KEY")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: readEnv("FORMS_FROM_EMAIL"),
        to,
        reply_to: submission.email,
        subject: subjectLine.slice(0, 200),
        text: notificationText(submission, dashboardUrl),
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) {
      console.error(`[forms] notification email failed: HTTP ${response.status}`);
    }
  } catch (error) {
    console.error("[forms] notification email failed", error);
  }
}
