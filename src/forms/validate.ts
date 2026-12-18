/**
 * Validation for the public website forms (contact, newsletter, giving).
 * Pure and shared: the browser uses it for early feedback, the server
 * re-runs it on every submission and never trusts the client.
 */

export const SUBMISSION_KINDS = [
  "contact",
  "newsletter",
  "donation",
  "pledge",
  "global_gift",
] as const;
export type SubmissionKind = (typeof SUBMISSION_KINDS)[number];

export const SUBMISSION_KIND_LABELS: Record<SubmissionKind, string> = {
  contact: "Contact message",
  newsletter: "Newsletter sign-up",
  donation: "Donation",
  pledge: "Pledge",
  global_gift: "Global Network gift",
};

export function isSubmissionKind(value: unknown): value is SubmissionKind {
  return typeof value === "string" && (SUBMISSION_KINDS as readonly string[]).includes(value);
}

/** One chosen area or category and the amount typed for it. */
export interface GiftLine {
  label: string;
  amount: number;
}

export interface SubmissionInput {
  kind: SubmissionKind;
  name?: string;
  email?: string;
  phone?: string;
  subject?: string;
  message?: string;
  /** Giving only. */
  gift?: {
    lines?: GiftLine[];
    currency?: string;
    frequency?: string;
    payment?: string;
    country?: string;
    region?: string;
    firstTime?: string;
    donorId?: string;
  };
  /** Honeypot: hidden from people, often filled in by spam bots. */
  website?: string;
}

export interface CleanSubmission {
  kind: SubmissionKind;
  name: string | null;
  email: string;
  phone: string | null;
  subject: string | null;
  message: string | null;
  details: Record<string, unknown> | null;
}

export type ValidationResult = { ok: true; data: CleanSubmission } | { ok: false; error: string };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_GIFT_LINES = 20;
/** A generous ceiling that still stops nonsense like 1e30. */
const MAX_AMOUNT = 1_000_000_000_000;

function text(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  // Drop control characters except newlines and tabs.
  // eslint-disable-next-line no-control-regex
  const cleaned = value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim();
  if (!cleaned) return null;
  return cleaned.slice(0, max);
}

function cleanLines(raw: unknown): GiftLine[] | null {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_GIFT_LINES) return null;
  const lines: GiftLine[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") return null;
    const record = entry as { label?: unknown; amount?: unknown };
    const label = text(record.label, 120);
    const amount = typeof record.amount === "number" ? record.amount : Number.NaN;
    if (!label || !Number.isFinite(amount) || amount < 0 || amount > MAX_AMOUNT) return null;
    lines.push({ label, amount: Math.round(amount * 100) / 100 });
  }
  return lines;
}

export function validateSubmission(input: unknown): ValidationResult {
  if (!input || typeof input !== "object")
    return { ok: false, error: "Check the form and try again." };
  const raw = input as Record<string, unknown>;
  if (!isSubmissionKind(raw["kind"])) return { ok: false, error: "Unknown form." };
  const kind = raw["kind"];

  const email = text(raw["email"], 254)?.toLowerCase() ?? "";
  if (!EMAIL_PATTERN.test(email)) return { ok: false, error: "Enter a valid email address." };

  const name = text(raw["name"], 200);
  const phone = text(raw["phone"], 40);
  const subject = text(raw["subject"], 200);
  const message = text(raw["message"], 5000);

  if (kind === "newsletter") {
    return {
      ok: true,
      data: { kind, name, email, phone: null, subject: null, message: null, details: null },
    };
  }

  if (!name) return { ok: false, error: "Enter your name." };

  if (kind === "contact") {
    if (!subject) return { ok: false, error: "Enter a subject." };
    if (!message) return { ok: false, error: "Enter a message." };
    return { ok: true, data: { kind, name, email, phone, subject, message, details: null } };
  }

  // Giving forms.
  const gift = (raw["gift"] && typeof raw["gift"] === "object" ? raw["gift"] : {}) as Record<
    string,
    unknown
  >;
  const lines = cleanLines(gift["lines"]);
  if (!lines) return { ok: false, error: "Choose at least one area and enter an amount." };
  const total = Math.round(lines.reduce((sum, line) => sum + line.amount, 0) * 100) / 100;
  if (total <= 0) return { ok: false, error: "Enter an amount for at least one chosen area." };

  const currency = kind === "global_gift" ? text(gift["currency"], 10) : "NGN";
  if (!currency) return { ok: false, error: "Choose a currency." };
  // A pledge is a promise to give later, so it carries no payment method.
  const payment = text(gift["payment"], 80);
  if (!payment && kind !== "pledge") return { ok: false, error: "Choose a payment method." };

  const details: Record<string, unknown> = { lines, total, currency };
  if (payment) details["payment"] = payment;
  const optional = ["frequency", "country", "region", "firstTime", "donorId"] as const;
  for (const key of optional) {
    const value = text(gift[key], 120);
    if (value) details[key] = value;
  }

  return { ok: true, data: { kind, name, email, phone, subject: null, message: null, details } };
}

/** Short plain-text summary of a gift, for emails and the dashboard list. */
export function giftSummary(details: Record<string, unknown> | null): string | null {
  if (!details) return null;
  const total = typeof details["total"] === "number" ? details["total"] : null;
  const currency = typeof details["currency"] === "string" ? details["currency"] : "";
  if (total === null) return null;
  const lines = Array.isArray(details["lines"]) ? (details["lines"] as GiftLine[]) : [];
  const areas = lines.map((line) => line.label).join(", ");
  const amount = total.toLocaleString("en-NG", { maximumFractionDigits: 2 });
  return `${currency} ${amount}${areas ? ` to ${areas}` : ""}`;
}
