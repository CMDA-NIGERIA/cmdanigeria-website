import { getRequest } from "@tanstack/react-start/server";
import { query } from "../admin/db/client";
import { notifyStaff } from "./notify";
import { ensureSubmissionsTable } from "./table";
import { validateSubmission } from "./validate";

export interface SubmitFormResult {
  ok: boolean;
  error?: string;
}

/** Submissions allowed from one address in the rate-limit window. */
const RATE_LIMIT = 8;
const RATE_WINDOW_MINUTES = 10;

const SAVE_FAILED =
  "Sorry, we couldn't send your form just now. Please try again, or email info@cmdanigeria.org.";

function requestInfo(): { ip: string | null; origin: string | null } {
  try {
    const request = getRequest();
    const forwarded = request.headers.get("x-forwarded-for");
    const ip = (forwarded?.split(",")[0] ?? request.headers.get("x-real-ip") ?? "").trim();
    let origin: string | null = null;
    try {
      origin = new URL(request.url).origin;
    } catch {
      origin = null;
    }
    return { ip: ip || null, origin };
  } catch {
    return { ip: null, origin: null };
  }
}

/** Store a one-way hash, not the address itself, just enough for rate limiting. */
async function hashIp(ip: string | null): Promise<string | null> {
  if (!ip) return null;
  const bytes = new TextEncoder().encode(`cmda-forms:${ip}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function submitForm(input: unknown): Promise<SubmitFormResult> {
  // Bots that fill the hidden field get a quiet success and nothing is stored.
  const honeypot = (input as { website?: unknown } | null)?.website;
  if (typeof honeypot === "string" && honeypot.trim()) return { ok: true };

  const result = validateSubmission(input);
  if (!result.ok) return { ok: false, error: result.error };
  const submission = result.data;

  const { ip, origin } = requestInfo();
  try {
    await ensureSubmissionsTable();
    const ipHash = await hashIp(ip);
    if (ipHash) {
      const recent = await query<{ c: number }>(
        `select count(*)::int as c from admin_form_submissions
         where ip_hash = $1 and created_at > now() - ($2 || ' minutes')::interval`,
        [ipHash, String(RATE_WINDOW_MINUTES)],
      );
      if ((recent[0]?.c ?? 0) >= RATE_LIMIT) {
        return {
          ok: false,
          error:
            "Too many forms sent from your connection. Please wait a few minutes and try again.",
        };
      }
    }

    await query(
      `insert into admin_form_submissions
         (kind, name, email, phone, subject, message, details, ip_hash)
       values ($1, $2, $3, $4, $5, $6, $7, $8)
       on conflict (email) where kind = 'newsletter' do nothing`,
      [
        submission.kind,
        submission.name,
        submission.email,
        submission.phone,
        submission.subject,
        submission.message,
        submission.details ? JSON.stringify(submission.details) : null,
        ipHash,
      ],
    );
  } catch (error) {
    console.error("[forms] saving submission failed", error);
    return { ok: false, error: SAVE_FAILED };
  }

  await notifyStaff(submission, origin ? `${origin}/admin/submissions` : null);
  return { ok: true };
}
