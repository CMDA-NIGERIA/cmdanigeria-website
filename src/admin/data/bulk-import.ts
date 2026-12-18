import { checkPasswordPolicy } from "../auth/password-policy";

/**
 * Bulk chapter-admin import: parsing pasted rows and generating temporary
 * passwords. Pure helpers shared by the Users page and the server action.
 */

export const BULK_IMPORT_MAX_ROWS = 200;

export interface BulkImportRow {
  /** 1-based line number in the pasted text, for error messages. */
  line: number;
  name: string;
  email: string;
  /** Chapter slug or chapter name, as typed. */
  chapter: string;
}

export interface BulkImportParse {
  rows: BulkImportRow[];
  errors: { line: number; message: string }[];
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function splitLine(line: string): string[] {
  // Tabs come from pasting spreadsheet cells; otherwise accept commas or semicolons.
  if (line.includes("\t")) return line.split("\t");
  const out: string[] = [];
  let current = "";
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i] as string;
    if (char === '"') {
      if (quoted && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        quoted = !quoted;
      }
    } else if (!quoted && (char === "," || char === ";")) {
      out.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  out.push(current);
  return out;
}

function isHeader(cells: string[]): boolean {
  const joined = cells.join(" ").toLowerCase();
  return joined.includes("email") && (joined.includes("name") || joined.includes("chapter"));
}

/** Parse "Name, Email, Chapter" rows — one admin per line. */
export function parseBulkImport(text: string): BulkImportParse {
  const rows: BulkImportRow[] = [];
  const errors: { line: number; message: string }[] = [];
  const seen = new Map<string, number>();
  const lines = text.split(/\r?\n/);

  lines.forEach((raw, index) => {
    const line = index + 1;
    if (!raw.trim()) return;
    const cells = splitLine(raw).map((cell) => cell.trim());
    if (rows.length === 0 && errors.length === 0 && isHeader(cells)) return;
    if (cells.length < 3 || cells.slice(0, 3).some((cell) => !cell)) {
      errors.push({ line, message: "Needs three values: name, email and chapter." });
      return;
    }
    const [name, rawEmail, chapter] = cells as [string, string, string];
    const email = rawEmail.toLowerCase();
    if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
      errors.push({ line, message: `“${rawEmail}” is not a valid email address.` });
      return;
    }
    if (name.length > 255) {
      errors.push({ line, message: "The name is too long." });
      return;
    }
    const key = `${email}|${chapter.toLowerCase()}`;
    const earlier = seen.get(key);
    if (earlier !== undefined) {
      errors.push({ line, message: `Same email and chapter as line ${earlier}.` });
      return;
    }
    seen.set(key, line);
    rows.push({ line, name, email, chapter });
  });

  if (rows.length > BULK_IMPORT_MAX_ROWS) {
    errors.push({
      line: rows[BULK_IMPORT_MAX_ROWS]?.line ?? 0,
      message: `Import at most ${BULK_IMPORT_MAX_ROWS} admins at a time.`,
    });
    rows.length = BULK_IMPORT_MAX_ROWS;
  }
  return { rows, errors };
}

export interface ChapterRef {
  slug: string;
  name: string;
  arm: string;
}

function normalize(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Match a typed chapter to a known chapter by slug, then by exact name. */
export function matchChapter(typed: string, chapters: ChapterRef[]): ChapterRef | null {
  const wanted = typed.trim().toLowerCase();
  const bySlug = chapters.find((chapter) => chapter.slug.toLowerCase() === wanted);
  if (bySlug) return bySlug;
  const normalized = normalize(typed);
  const byName = chapters.filter((chapter) => normalize(chapter.name) === normalized);
  return byName.length === 1 ? (byName[0] as ChapterRef) : null;
}

// No 0/O, 1/l/I: these passwords are read off a screen and typed by hand.
const PASSWORD_ALPHABET = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const PASSWORD_GROUPS = 4;
const PASSWORD_GROUP_LENGTH = 4;

/**
 * A random temporary password like `k7Qm-xR4p-Hn2w-Tb9z` (about 93 bits),
 * drawn with rejection sampling so every character is equally likely.
 */
export function generateTemporaryPassword(
  context: { email?: string; name?: string } = {},
  random: (bytes: Uint8Array) => Uint8Array = (bytes) => crypto.getRandomValues(bytes),
): string {
  const limit = 256 - (256 % PASSWORD_ALPHABET.length);
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const chars: string[] = [];
    while (chars.length < PASSWORD_GROUPS * PASSWORD_GROUP_LENGTH) {
      for (const byte of random(new Uint8Array(32))) {
        if (byte >= limit) continue;
        chars.push(PASSWORD_ALPHABET[byte % PASSWORD_ALPHABET.length] as string);
        if (chars.length === PASSWORD_GROUPS * PASSWORD_GROUP_LENGTH) break;
      }
    }
    const groups: string[] = [];
    for (let i = 0; i < PASSWORD_GROUPS; i += 1) {
      groups.push(chars.slice(i * PASSWORD_GROUP_LENGTH, (i + 1) * PASSWORD_GROUP_LENGTH).join(""));
    }
    const password = groups.join("-");
    if (!checkPasswordPolicy(password, context)) return password;
  }
  throw new Error("Could not generate a temporary password.");
}

export type BulkImportStatus = "created" | "role_added" | "already_admin" | "error";

export interface BulkImportResultRow {
  line: number;
  name: string;
  email: string;
  chapterSlug: string | null;
  chapterName: string | null;
  status: BulkImportStatus;
  /** Only for newly created accounts, shown once. */
  temporaryPassword?: string;
  message?: string;
}

export interface BulkImportResult {
  ok: boolean;
  error?: string;
  results: BulkImportResultRow[];
}

function csvCell(value: string): string {
  // Neutralise spreadsheet formulas and quote every cell.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

/** CSV of results for the admin to hand out, including temporary passwords. */
export function bulkResultsToCsv(results: BulkImportResultRow[], loginUrl: string): string {
  const header = [
    "Name",
    "Email",
    "Chapter",
    "Status",
    "Temporary password",
    "Sign-in page",
    "Note",
  ];
  const lines = [header.map(csvCell).join(",")];
  for (const row of results) {
    lines.push(
      [
        row.name,
        row.email,
        row.chapterName ?? row.chapterSlug ?? "",
        row.status,
        row.temporaryPassword ?? "",
        loginUrl,
        row.message ?? "",
      ]
        .map(csvCell)
        .join(","),
    );
  }
  return lines.join("\r\n") + "\r\n";
}
